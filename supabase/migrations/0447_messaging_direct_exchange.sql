-- =============================================================================
-- 0447_messaging_direct_exchange.sql
-- L4J line 02 (jalons/l4j/02.md; l4j/modele.md §1 to §3; 04 §5.7.2 (1); 03 C(50); 12 RG147 to RG149,
-- RG151, RG152; D112).
--
-- A member writes to INFLUXX outside any campaign: a direct exchange, opened by the member for himself
-- or by an agent from the account, with one member, a responsible agent or else the queue « Messages
-- sans commercial ». No introduction, no deal, no reveal: nothing is written in matching nor billing and
-- identity_revealed_at is never set. The subject (12 RG148) never reaches the register, an e-mail, a
-- journal nor an alert: it leaves the base through the read doors only (here the list of queue 16).
-- Signalled I-4 (03): two columns of messaging.conversations with their CHECK and composite key; column
-- grants and an UPDATE policy of influx_intro_owner (the take, internal session in aal2, kind direct);
-- its reads of the SLA of queue 16 and of AL77; one helper of influx_read_definer and its read of the
-- subject (a subject and a date, never a body);
-- four SECURITY DEFINER doors; two event types (conversation.direct_opened, conversation.direct_taken).
--
-- 1. messaging.conversations gains owner_agent_id and owner_assigned_at (modele §2): null outside a direct
--    exchange, set together, an internal account through the composite key of 0404; owner_assigned_at is
--    dated by the base (guard_conversation_write, recreated) and never moves without the owner.
-- 2. The catalogue: queue 16 direct_unassigned « Messages sans commercial » ({agent,admin}, no lock, claim
--    240 and decision 480 business minutes, provisional); AL77 (etat, {"after_months":12}), a direct
--    exchange without a message for twelve months, for its owner or else queue 16, computed at read time
--    (no task, modele §1); the event types conversation.direct_opened and conversation.direct_taken.
-- 3. The rights of influx_intro_owner: owner_agent_id written at the opening and by the take, the two
--    columns read (never the subject); the take's UPDATE policy; the SLA of queue 16 and AL77 read.
-- 4. The helper of influx_read_definer: messaging.direct_exchange_reads(uuid[]), the subject of each given
--    direct exchange and its oldest party message without an agent reply after it (the rule of 0436), a
--    date; the subject reaches the agents through it alone (influx_intro_owner never reads it, L4A-T4).
-- 5. The doors of influx_intro_owner:
--    - messaging.open_direct(text, uuid): a member for himself (42501 otherwise), an agent or an
--      administrator in aal2 for an active member account; an exchange not closed is returned, nothing
--      written; otherwise the conversation (direct, open), the member participant, the agent of modele
--      §2 (the opener; for a member, the owner of his most recent approved introduction whose thread is
--      not closed nor archived, if that agent is active, else nobody), conversation.opened in the
--      member's aparté {opened_by}, LAST the register conversation.direct_opened {opened_by_role,
--      assignment, owner_agent_id}. Concurrency: insert ... on conflict on conversations_open_direct_idx,
--      then the winner re-read (created false, nothing written).
--    - messaging.take_direct_exchange(uuid): FOR UPDATE; the taker becomes owner and participant,
--      agent.joined {agent_id} in the member's aparté, LAST conversation.direct_taken; 55000
--      already_taken while the owner is an active participant.
--    - messaging.list_direct_queue() and messaging.direct_queue_counters(): the derived entries of queue
--      16, their wait, AL1 at business_deadline(waiting_since, target_claim_minutes), AL77.
--    - messaging.direct_dormant_before() (SECURITY INVOKER, for the doors of influx_intro_owner): the
--      instant before which an exchange without a message is dormant (AL77), null when AL77 is inactive;
--      the one place of the rule, for the agent list of L4J line 03.
-- 6. End-state assertions (T16).
--
-- Untouched: the read and send doors (L4J line 03); the indexes and constraints of 0404 (the new
-- constraints bear on the new columns only).
--
-- Errors: 22023 subject_invalid, account_required, agent_unavailable; 42501 forbidden; P0002 not_found;
-- 55000 account_not_active, already_taken, entry_closed; 40001 direct_exchange_retry (a concurrent
-- opening whose exchange was closed before it could be re-read).
--
-- Micro-gaps:
--   EC-L4J-02-1  an owner is inactive (queue 16, the take) when he is no longer an active agent
--                participant of the exchange: the departure of modele §2. The deactivation of an agent
--                account and the reassignment are Lot 5.
--   EC-L4J-02-2  queue 16 lists the active exchanges without an active owner and, AL77 being addressed to
--                queue 16 when there is no owner, the dormant ones in state open too.
--   EC-L4J-02-3  RG149 retains the most recent approved introduction of the member (either side) that has
--                no closed nor archived thread; an approved introduction not yet revealed counts as open.
--                Its agent inactive: nobody (the next introduction is not tried, modele §2).
--   EC-L4J-02-4  the register of the opening carries owner_agent_id (who answers, null for the queue) next
--                to the two keys of the model; the take carries the previous owner. Never the subject nor
--                the member's account (the conversation names it).
--   EC-L4J-02-5  the take writes agent.joined only when the taker joins; an agent already participant
--                becomes owner without a card. An administrator opens or takes with an active agent
--                profile only (identity.lock_introduction_agent, the rule of 0437).
--   EC-L4J-02-6  the subject is stored trimmed (btrim), the length of 0404 checked on it (3 to 80).
--   EC-L4J-02-7  AL77 recipients: the owner, else queue 16 ({agent, admin}, the roles of the queue).
--
-- ROLLBACK: drop the doors of 5 and the helper of 4, revoke its read of the subject; drop the policies
-- and revoke the grants of 3;
-- recreate guard_conversation_write (0404); drop the constraints and the two columns of 1; delete AL77,
-- the SLA and the queue direct_unassigned, and the two event types.
-- =============================================================================

-- 1. The responsible agent of a direct exchange (modele §2) -------------------------------------------

alter table messaging.conversations
  add column if not exists owner_agent_id     uuid,
  add column if not exists owner_assigned_at  timestamptz;

alter table messaging.conversations
  drop constraint if exists conversations_owner_direct_only;
alter table messaging.conversations
  add constraint conversations_owner_direct_only check (
    num_nonnulls(owner_agent_id, owner_assigned_at) = 0
    or (kind = 'direct' and owner_agent_id is not null and owner_assigned_at is not null
        and owner_assigned_at >= opened_at));
alter table messaging.conversations
  drop constraint if exists conversations_owner_internal_fk;
alter table messaging.conversations
  add constraint conversations_owner_internal_fk
    foreign key (owner_agent_id, author_is_internal)
    references identity.account_roles (account_id, is_internal);

comment on column messaging.conversations.owner_agent_id is
  '0447 (l4j/modele.md §2; 12 RG149): the responsible agent of a DIRECT exchange (null for an '
  'introduction, CHECK), an internal account (composite key of 0404), always a participant: the opener '
  'agent, or the owner of the member''s most recent approved introduction, or the agent who took it from '
  'queue 16. Null: the exchange waits in queue 16. Never read by a member through this column.';
comment on column messaging.conversations.owner_assigned_at is
  '0447: when owner_agent_id was last set, dated by the base (guard_conversation_write); never moves '
  'without the owner.';

-- the dating of the owner, recreated from 0404 (its rules unchanged)
create or replace function messaging.guard_conversation_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    -- 12 RG24: no state deletes a thread, for nobody
    if current_user like 'influx\_%' then
      raise exception 'conversation_kept'
        using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_kept';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    -- a door opens a conversation open and blank, dated by the base
    if current_user like 'influx\_%' then
      new.opened_at := pg_catalog.now();
      new.created_at := new.opened_at;
      new.updated_at := new.opened_at;
      if new.state is distinct from 'open'::messaging.conversation_state
         or new.reopen_count is distinct from 0::smallint
         or num_nonnulls(new.paused_at, new.pause_reason_code, new.paused_by_account_id,
                         new.pause_comment, new.closed_at, new.closure_reason_code,
                         new.closed_by_account_id, new.closure_comment, new.reopened_at,
                         new.reopened_by_account_id, new.archived_at) > 0 then
        raise exception 'conversation_born_open'
          using errcode = 'check_violation', detail = 'conversation_born_open';
      end if;
      -- 0447: an owner given at the opening is assigned at the opening
      new.owner_assigned_at := case when new.owner_agent_id is not null then new.opened_at end;
    end if;
    return new;
  end if;
  -- UPDATE: the kind, the anchor, the subject and the opening never change
  if new.id is distinct from old.id
     or new.kind is distinct from old.kind
     or new.introduction_id is distinct from old.introduction_id
     or new.direct_account_id is distinct from old.direct_account_id
     or new.subject is distinct from old.subject
     or new.opened_at is distinct from old.opened_at
     or new.created_at is distinct from old.created_at then
    raise exception 'conversation_immutable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_immutable';
  end if;
  -- 0447 (l4j/modele.md §2): a change of owner is dated by the base; the date never moves alone
  if new.owner_agent_id is distinct from old.owner_agent_id then
    new.owner_assigned_at := case when new.owner_agent_id is not null then pg_catalog.now() end;
  elsif new.owner_assigned_at is distinct from old.owner_assigned_at then
    raise exception 'conversation_immutable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_immutable';
  end if;
  return new;
end
$$;

comment on function messaging.guard_conversation_write() is
  '0404 (04 §5.7, 12 RG24), 0447 (l4j/modele.md §2): BEFORE INSERT OR UPDATE OR DELETE on '
  'messaging.conversations. For the roles influx_%: 23514 conversation_born_open unless born open and '
  'blank (dated by the base, owner_assigned_at with it when an owner is given), 55000 conversation_kept '
  'on a DELETE. For every role: 55000 conversation_immutable when the id, the kind, the introduction, the '
  'member, the subject, opened_at or created_at changes, or owner_assigned_at without the owner; a change '
  'of owner dates owner_assigned_at. SECURITY INVOKER.';

revoke all on function messaging.guard_conversation_write()
  from public, anon, authenticated, service_role;

-- 2. The catalogue (modele §1, §2) -------------------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('conversation.direct_opened', 'messaging', 'conversation', 'info',      'exported'),
  ('conversation.direct_taken',  'messaging', 'conversation', 'sensitive', 'exported')
on conflict (code) do nothing;

insert into backoffice.queues
  (code, label_key, spec_document, handled_by_roles, allows_bulk_action, has_lock)
values
  ('direct_unassigned', 'queue.direct_unassigned', '12 RG149; l4j/modele.md §2', '{agent,admin}',
   false, false)
on conflict (code) do nothing;

insert into backoffice.sla_policies
  (queue_code, target_claim_minutes, target_decision_minutes, business_hours,
   escalate_after_minutes, is_provisional)
values
  -- 12 RG149: one business day; taken within 4 business hours (l4j/modele.md §2), provisional
  ('direct_unassigned', 240, 480, default, default, true)
on conflict (queue_code) do nothing;

set constraints backoffice.queues_sla_policy_fk immediate;

insert into backoffice.alert_definitions
  (code, label_key, nature, threshold_value, recipient_roles, source_document) values
  ('AL77', 'alert.AL77', 'etat', '{"after_months": 12}'::jsonb,
   array['owner_agent', 'agent', 'admin'], '12 RG152; l4j/modele.md §1, §2')
on conflict (code) do nothing;

-- 3. The rights of influx_intro_owner ----------------------------------------------------------------

-- never the subject (L4A-T4): it reaches the agents through influx_read_definer alone (4)
grant insert (owner_agent_id), update (owner_agent_id), select (owner_agent_id, owner_assigned_at)
  on messaging.conversations to influx_intro_owner;

-- the take: an internal session in aal2, a direct exchange, the taker its owner
drop policy if exists conversations_intro_owner_direct_take_update on messaging.conversations;
create policy conversations_intro_owner_direct_take_update on messaging.conversations
  for update to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2())
         and kind = 'direct')
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and kind = 'direct'
              and owner_agent_id = (select influx.current_account_id()));

-- the delay of queue 16 (also read by backoffice.business_deadline()) and AL77
drop policy if exists sla_policies_intro_owner_direct_select on backoffice.sla_policies;
create policy sla_policies_intro_owner_direct_select on backoffice.sla_policies
  for select to influx_intro_owner using (queue_code = 'direct_unassigned');
drop policy if exists alert_definitions_intro_owner_direct_select on backoffice.alert_definitions;
create policy alert_definitions_intro_owner_direct_select on backoffice.alert_definitions
  for select to influx_intro_owner using (code = 'AL77');

-- 4. The helper of influx_read_definer, created as its owner (03 P7 rule 5) ---------------------------

-- the subject of a direct exchange, for an agent or an administrator in aal2 (its policy of 0436)
grant select (subject) on messaging.conversations to influx_read_definer;

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_read_definer', current_user);
end
$$;
grant create on schema messaging to influx_read_definer;
set role influx_read_definer;

-- per direct exchange, its subject and the oldest party message after which no agent wrote
-- (« À répondre », 0436)
create or replace function messaging.direct_exchange_reads(p_conversation_ids uuid[])
returns table (
  conversation_id  uuid,
  subject          text,
  awaiting_since   timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id,
         c.subject,
         (select pg_catalog.min(m.created_at)
            from messaging.messages m
           where m.conversation_id = c.id
             and m.kind = 'member'
             and m.sender_role in ('advertiser', 'creator')
             and not exists (select 1
                               from messaging.messages r
                              where r.conversation_id = c.id
                                and r.kind = 'member'
                                and r.sender_role = 'agent'
                                and (r.created_at, r.id) > (m.created_at, m.id)))
    from messaging.conversations c
   where c.id = any (p_conversation_ids)
     and c.kind = 'direct'
     and influx.current_account_role()::text in ('agent', 'admin')
     and influx.has_aal2()
$$;

comment on function messaging.direct_exchange_reads(uuid[]) is
  '0447 (l4j/modele.md §2; 12 RG148, RG149): for each given DIRECT exchange, for an agent or an '
  'administrator in aal2, its subject and the date of the oldest member message of the member after '
  'which no agent wrote (null when none; the order of 0436, created_at then id). Never a body nor an '
  'author; the subject reaches the doors of influx_intro_owner through here alone (queue 16 here, the '
  'agent list of L4J line 03). SECURITY DEFINER owned by influx_read_definer, empty search_path; EXECUTE '
  'for influx_intro_owner alone.';

revoke all on function messaging.direct_exchange_reads(uuid[])
  from public, anon, authenticated, service_role;
grant execute on function messaging.direct_exchange_reads(uuid[]) to influx_intro_owner;

reset role;
revoke create on schema messaging from influx_read_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_read_definer', current_user);
end
$$;

-- 5. The doors of influx_intro_owner, created as their owner -----------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

-- 5.1 AL77 (modele §1; 12 RG152): the instant before which an exchange without a message is dormant
create or replace function messaging.direct_dormant_before()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.now()
         - pg_catalog.make_interval(months => (d.threshold_value ->> 'after_months')::integer)
    from backoffice.alert_definitions d
   where d.code = 'AL77' and d.is_active
     and d.threshold_value ? 'after_months'
$$;

comment on function messaging.direct_dormant_before() is
  '0447 (l4j/modele.md §1; 12 RG152): now() less the after_months of AL77, the instant at or before which '
  'a direct exchange not closed whose last message (or opening) falls is dormant; null when AL77 is '
  'inactive. The one place of the rule (queue 16 here, the agent list of L4J line 03). SECURITY INVOKER '
  'owned by influx_intro_owner, called by its doors alone.';

-- 5.2 the opening (modele §3; 03 C(50); 12 RG147 to RG149)
create or replace function messaging.open_direct(
  p_subject     text,
  p_account_id  uuid default null)
returns table (
  conversation_id  uuid,
  created          boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller        uuid := influx.current_account_id();
  v_role          identity.account_role := influx.current_account_role();
  v_subject       text := pg_catalog.btrim(p_subject);
  v_member        uuid;
  v_member_role   messaging.participant_role;
  v_active        boolean;
  v_owner         uuid;
  v_assignment    text;
  v_conversation  uuid;
begin
  if v_caller is null or v_role is null then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  if v_role::text in ('advertiser', 'creator') then
    -- 03 C(50): a member opens his own exchange, never another's
    if p_account_id is not null and p_account_id <> v_caller
       or not exists (select 1 from identity.account_roles r
                       where r.account_id = v_caller and r.role = v_role) then
      raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
    end if;
    v_member := v_caller;
    v_member_role := v_role::text::messaging.participant_role;
  else
    -- an agent or an administrator in aal2, from the account (12 RG148)
    perform messaging.require_internal_session();
    if p_account_id is null then
      raise exception 'account_required'
        using errcode = 'invalid_parameter_value', detail = 'account_required';
    end if;
    select r.role::text::messaging.participant_role into v_member_role
      from identity.account_roles r
     where r.account_id = p_account_id and r.role in ('advertiser', 'creator')
     order by r.role
     limit 1;
    if not found then
      raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
    end if;
    v_member := p_account_id;
  end if;
  -- 12 RG148: a subject of 3 to 80 characters (EC-L4J-02-6)
  if v_subject is null or pg_catalog.length(v_subject) not between 3 and 80 then
    raise exception 'subject_invalid'
      using errcode = 'invalid_parameter_value', detail = 'subject_invalid';
  end if;
  -- the member account judged under its lock (0410)
  select l.is_active into v_active
    from identity.lock_introduction_parties(array[v_member]) l;
  if not coalesce(v_active, false) then
    raise exception 'account_not_active'
      using errcode = 'object_not_in_prerequisite_state', detail = 'account_not_active';
  end if;

  -- 12 RG148: the exchange not closed is returned, nothing written
  select c.id into v_conversation
    from messaging.conversations c
   where c.direct_account_id = v_member and c.kind = 'direct'
     and c.state not in ('closed', 'archived');
  if found then
    return query select v_conversation, false;
    return;
  end if;

  -- modele §2, 12 RG149: who answers
  if v_member = v_caller then
    select i.owner_agent_id into v_owner
      from matching.introductions i
     where (i.advertiser_account_id = v_member or i.creator_account_id = v_member)
       and i.status = 'approved'
       and not exists (select 1 from messaging.conversations t
                        where t.introduction_id = i.id and t.state in ('closed', 'archived'))
     order by i.created_at desc, i.id desc
     limit 1;
    if v_owner is not null and identity.lock_introduction_agent(v_owner) then
      v_assignment := 'introduction_owner';
    else
      v_owner := null;
      v_assignment := 'queue';
    end if;
  else
    if not identity.lock_introduction_agent(v_caller) then
      raise exception 'agent_unavailable'
        using errcode = 'invalid_parameter_value', detail = 'agent_unavailable';
    end if;
    v_owner := v_caller;
    v_assignment := 'opener';
  end if;

  -- modele §1: a concurrent opening of the same member meets the unique index; the winner re-read
  insert into messaging.conversations as c (kind, direct_account_id, subject, owner_agent_id)
  values ('direct', v_member, v_subject, v_owner)
  on conflict (direct_account_id) where kind = 'direct' and state not in ('closed', 'archived')
  do nothing
  returning c.id into v_conversation;
  if v_conversation is null then
    select c.id into v_conversation
      from messaging.conversations c
     where c.direct_account_id = v_member and c.kind = 'direct'
       and c.state not in ('closed', 'archived');
    if not found then
      raise exception 'direct_exchange_retry'
        using errcode = 'serialization_failure', detail = 'direct_exchange_retry';
    end if;
    return query select v_conversation, false;
    return;
  end if;

  -- the member first: the channel of a direct exchange is derived from his role (0405)
  insert into messaging.conversation_participants (conversation_id, account_id, participant_role)
  values (v_conversation, v_member, v_member_role);
  if v_owner is not null then
    insert into messaging.conversation_participants (conversation_id, account_id, participant_role)
    values (v_conversation, v_owner, 'agent');
  end if;
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), v_conversation,
          (v_member_role::text || '_private')::messaging.message_channel, 'system',
          'conversation.opened',
          pg_catalog.jsonb_build_object('opened_by',
                                        case when v_member = v_caller then 'member' else 'agent' end));

  -- last: the register, never the subject (12 RG148)
  perform audit.append('conversation.direct_opened', 'conversation', v_conversation,
                       pg_catalog.jsonb_build_object('opened_by_role', v_role::text,
                                                     'assignment', v_assignment,
                                                     'owner_agent_id', v_owner));
  return query select v_conversation, true;
end
$$;

comment on function messaging.open_direct(text, uuid) is
  '0447 (l4j/modele.md §1 to §3; 03 C(50); 12 RG147 to RG149): a member opens HIS direct exchange '
  '(p_account_id null or his own, 42501 forbidden otherwise); an agent or an administrator in aal2 opens '
  'one for an active member account (22023 account_required, P0002 not_found, 22023 agent_unavailable). '
  'Subject 3 to 80 once trimmed (22023 subject_invalid); the member active under its lock (55000 '
  'account_not_active). An exchange not closed: returned, created false, nothing written. Otherwise the '
  'conversation (direct, open), the member participant, the agent of modele §2 (the opener; for a member '
  'the owner of his most recent approved introduction whose thread is not closed nor archived, if '
  'active; else nobody, queue 16), conversation.opened {opened_by} in the member''s aparté, LAST '
  'conversation.direct_opened {opened_by_role, assignment, owner_agent_id}. Never the subject outside '
  'the read doors; nothing in matching nor billing. SECURITY DEFINER owned by influx_intro_owner; '
  'EXECUTE for influx_advertiser, influx_creator, influx_agent and influx_admin.';

-- 5.3 the exclusive take of an exchange without an active owner (modele §2)
create or replace function messaging.take_direct_exchange(p_conversation_id uuid)
returns table (
  conversation_id    uuid,
  owner_agent_id     uuid,
  owner_assigned_at  timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_caller    uuid := influx.current_account_id();
  v_conv      record;
  v_channel   messaging.message_channel;
  v_assigned  timestamptz;
  v_joined    boolean := false;
begin
  select c.state, c.owner_agent_id as owner, c.direct_account_id as member into v_conv
    from messaging.conversations c
   where c.id = p_conversation_id and c.kind = 'direct'
     for update;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if v_conv.state in ('closed', 'archived') then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;
  -- EC-L4J-02-1: the owner is active while he takes part; the second taker loses
  if v_conv.owner is not null
     and exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = v_conv.owner
                    and p.participant_role = 'agent'
                    and p.left_at is null) then
    raise exception 'already_taken'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_taken';
  end if;
  if not identity.lock_introduction_agent(v_caller) then
    raise exception 'agent_unavailable'
      using errcode = 'invalid_parameter_value', detail = 'agent_unavailable';
  end if;

  update messaging.conversations c
     set owner_agent_id = v_caller
   where c.id = p_conversation_id
  returning c.owner_assigned_at into v_assigned;

  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = v_caller
                    and p.left_at is null) then
    insert into messaging.conversation_participants
      (conversation_id, account_id, participant_role, added_by_account_id)
    values (p_conversation_id, v_caller, 'agent', v_caller);
    v_joined := true;
  end if;
  if v_joined then
    -- the member reads who answers him now, in his aparté (EC-L4J-02-5)
    select (p.participant_role::text || '_private')::messaging.message_channel into v_channel
      from messaging.conversation_participants p
     where p.conversation_id = p_conversation_id
       and p.account_id = v_conv.member
       and p.participant_role in ('advertiser', 'creator')
     order by p.participant_role
     limit 1;
    insert into messaging.messages (id, conversation_id, channel, kind, system_event_code,
                                    system_params)
    values (pg_catalog.gen_random_uuid(), p_conversation_id, v_channel, 'system', 'agent.joined',
            pg_catalog.jsonb_build_object('agent_id', v_caller));
  end if;

  perform audit.append('conversation.direct_taken', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('agent_id', v_caller,
                                                     'previous_owner_agent_id', v_conv.owner,
                                                     'state', v_conv.state));
  return query select p_conversation_id, v_caller, v_assigned;
end
$$;

comment on function messaging.take_direct_exchange(uuid) is
  '0447 (l4j/modele.md §2; 12 RG149): an agent or an administrator in aal2 (42501 forbidden) takes a '
  'direct exchange not closed (P0002 not_found, 55000 entry_closed) whose owner is null or no longer an '
  'active participant (55000 already_taken otherwise; the row locked FOR UPDATE, the second taker '
  'waits, then loses). The taker, active with an agent profile (22023 agent_unavailable), becomes owner '
  '(owner_assigned_at dated by the base) and participant, agent.joined {agent_id} in the member''s '
  'aparté when he joins; LAST conversation.direct_taken {agent_id, previous_owner_agent_id, state}. '
  'SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_agent and influx_admin.';

-- 5.4 queue 16: the exchanges waiting for an agent, by their wait (modele §2)
create or replace function messaging.list_direct_queue()
returns table (
  conversation_id          uuid,
  member_account_id        uuid,
  member_role              messaging.participant_role,
  subject                  text,
  state                    messaging.conversation_state,
  opened_at                timestamptz,
  previous_owner_agent_id  uuid,
  awaiting_reply           boolean,
  waiting_since            timestamptz,
  claim_due_at             timestamptz,
  last_message_at          timestamptz,
  dormant                  boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role     identity.account_role := messaging.require_internal_session();
  v_claim    integer;
  v_dormant  timestamptz := messaging.direct_dormant_before();
begin
  -- TM3.5 (D39): the target is data of backoffice.sla_policies
  select p.target_claim_minutes into v_claim
    from backoffice.sla_policies p
   where p.queue_code = 'direct_unassigned';

  return query
    with direct as (
      select c.id, c.direct_account_id, c.state, c.opened_at, c.owner_agent_id,
             (select pg_catalog.max(a.last_message_at)
                from messaging.conversation_channel_activity a
               where a.conversation_id = c.id) as last_at
        from messaging.conversations c
       where c.kind = 'direct'
         and c.state in ('open', 'active')
         and not exists (select 1 from messaging.conversation_participants p
                          where p.conversation_id = c.id
                            and p.account_id = c.owner_agent_id
                            and p.participant_role = 'agent'
                            and p.left_at is null)),
    entries as (
      select d.id, d.direct_account_id, d.state, d.opened_at, d.owner_agent_id, d.last_at,
             coalesce(v_dormant is not null and coalesce(d.last_at, d.opened_at) <= v_dormant,
                      false) as is_dormant
        from direct d),
    queued as (
      select e.* from entries e where e.state = 'active' or e.is_dormant),
    waits as (
      select w.conversation_id as id, w.subject, w.awaiting_since
        from messaging.direct_exchange_reads(
               (select coalesce(pg_catalog.array_agg(q.id), '{}') from queued q)) w)
    select q.id, q.direct_account_id, m.participant_role, w.subject, q.state, q.opened_at,
           q.owner_agent_id, w.awaiting_since is not null,
           coalesce(w.awaiting_since, q.opened_at),
           backoffice.business_deadline('direct_unassigned', coalesce(w.awaiting_since, q.opened_at),
                                        v_claim),
           q.last_at, q.is_dormant
      from queued q
      left join waits w on w.id = q.id
      left join lateral (select p.participant_role
                           from messaging.conversation_participants p
                          where p.conversation_id = q.id
                            and p.account_id = q.direct_account_id
                            and p.participant_role in ('advertiser', 'creator')
                          order by p.participant_role
                          limit 1) m on true
     order by coalesce(w.awaiting_since, q.opened_at), q.id;
end
$$;

comment on function messaging.list_direct_queue() is
  '0447 (l4j/modele.md §1, §2; 12 RG149, RG152; 15 queue 16): for an agent or an administrator in aal2 '
  '(42501 forbidden), the derived entries of queue « Messages sans commercial »: a direct exchange '
  'active (or dormant, AL77, EC-L4J-02-2) whose owner is null or no longer an active participant '
  '(EC-L4J-02-1); the member, his role, the subject, the state, the opening, the previous owner, '
  'awaiting_reply and waiting_since (the oldest member message without a reply, else the opening), '
  'claim_due_at (business_deadline of target_claim_minutes), the last message, dormant (AL77). By '
  '(waiting_since, id). Never a message text. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_agent and influx_admin.';

-- 5.5 the counters of queue 16, AL1 and AL77 (AL3 without object: no lock)
create or replace function messaging.direct_queue_counters()
returns table (
  as_of                 timestamptz,
  pending               integer,
  oldest_waiting_since  timestamptz,
  awaiting_reply        integer,
  claim_target_minutes  integer,
  decision_minutes      integer,
  never_claimed         integer,
  never_claimed_since   timestamptz,
  dormant               integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_claim     integer;
  v_decision  integer;
  v_al1       boolean;
  v_al77      boolean;
begin
  select p.target_claim_minutes, p.target_decision_minutes into v_claim, v_decision
    from backoffice.sla_policies p
   where p.queue_code = 'direct_unassigned';
  select coalesce(bool_or(d.code = 'AL1' and d.is_active), false),
         coalesce(bool_or(d.code = 'AL77' and d.is_active), false)
    into v_al1, v_al77
    from backoffice.alert_definitions d
   where d.code in ('AL1', 'AL77');

  return query
    with q as (select * from messaging.list_direct_queue()),
    late as (
      -- AL1: never taken at business_deadline(waiting_since, target_claim_minutes)
      select l.waiting_since from q l
       where v_al1 and l.claim_due_at is not null and l.claim_due_at <= pg_catalog.now())
    select pg_catalog.now(),
           (select pg_catalog.count(*)::integer from q),
           (select pg_catalog.min(x.waiting_since) from q x),
           (select pg_catalog.count(*)::integer from q x where x.awaiting_reply),
           v_claim, v_decision,
           case when v_al1 and v_claim is not null
                then (select pg_catalog.count(*)::integer from late) end,
           (select pg_catalog.min(l.waiting_since) from late l),
           case when v_al77 then (select pg_catalog.count(*)::integer from q x where x.dormant) end;
end
$$;

comment on function messaging.direct_queue_counters() is
  '0447 (l4j/modele.md §1, §2; 15 RG36, §F A1): one row of counters of queue 16 for an internal session '
  '(42501 forbidden): pending, the oldest wait, awaiting_reply, the targets of backoffice.sla_policies; '
  'AL1 (never_claimed, since): an entry not taken at business_deadline(waiting_since, '
  'target_claim_minutes); AL77 (dormant). An inactive definition: its counter null. AL3 has no object '
  '(no lock). No journal. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent and influx_admin.';

revoke all on function messaging.direct_dormant_before()
  from public, anon, authenticated, service_role;
revoke all on function messaging.open_direct(text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function messaging.take_direct_exchange(uuid)
  from public, anon, authenticated, service_role;
revoke all on function messaging.list_direct_queue()
  from public, anon, authenticated, service_role;
revoke all on function messaging.direct_queue_counters()
  from public, anon, authenticated, service_role;
grant execute on function messaging.open_direct(text, uuid)
  to influx_advertiser, influx_creator, influx_agent, influx_admin;
grant execute on function messaging.take_direct_exchange(uuid) to influx_agent, influx_admin;
grant execute on function messaging.list_direct_queue() to influx_agent, influx_admin;
grant execute on function messaging.direct_queue_counters() to influx_agent, influx_admin;

reset role;
revoke create on schema messaging from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 6. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  v_fn       record;
begin
  -- modele §2: the owner bounded to a direct exchange, an internal account
  if not exists (select 1 from pg_catalog.pg_constraint k
                  where k.conrelid = 'messaging.conversations'::regclass
                    and k.conname = 'conversations_owner_direct_only' and k.contype = 'c')
     or not exists (select 1 from pg_catalog.pg_constraint k
                     where k.conrelid = 'messaging.conversations'::regclass
                       and k.conname = 'conversations_owner_internal_fk' and k.contype = 'f'
                       and k.confrelid = 'identity.account_roles'::regclass) then
    raise exception 'T16 0447: the owner of a direct exchange is not bounded';
  end if;

  -- the owner of the doors writes the owner alone, never the date, never reads the subject;
  -- agents, administrators and members still hold nothing on the conversations but their reads (X1)
  if pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.conversations',
                                     'owner_assigned_at', 'INSERT,UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.conversations', 'subject',
                                        'SELECT,UPDATE')
     or pg_catalog.has_any_column_privilege('influx_agent', 'messaging.conversations',
                                            'SELECT,INSERT,UPDATE')
     or pg_catalog.has_any_column_privilege('influx_admin', 'messaging.conversations',
                                            'SELECT,INSERT,UPDATE')
     or pg_catalog.has_column_privilege('influx_advertiser', 'messaging.conversations',
                                        'owner_agent_id', 'SELECT')
     or pg_catalog.has_column_privilege('influx_creator', 'messaging.conversations',
                                        'owner_agent_id', 'SELECT') then
    raise exception 'T16 0447: a right on the owner or the subject is not that of modele §2';
  end if;
  if not exists (select 1 from pg_catalog.pg_policies p
                  where p.schemaname = 'messaging' and p.tablename = 'conversations'
                    and p.policyname = 'conversations_intro_owner_direct_take_update'
                    and p.roles = array['influx_intro_owner']::name[]
                    and p.qual like '%has_aal2()%' and p.qual like '%''direct''%'
                    and p.with_check like '%owner_agent_id = %current_account_id()%') then
    raise exception 'T16 0447: the take policy is not that of modele §2';
  end if;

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
              ('messaging.direct_exchange_reads(uuid[])', 'influx_read_definer', true,
               'influx_intro_owner'),
              ('messaging.direct_dormant_before()', 'influx_intro_owner', false, ''),
              ('messaging.open_direct(text,uuid)', 'influx_intro_owner', true,
               'influx_admin,influx_advertiser,influx_agent,influx_creator'),
              ('messaging.take_direct_exchange(uuid)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.list_direct_queue()', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.direct_queue_counters()', 'influx_intro_owner', true,
               'influx_admin,influx_agent'))
           e (name, owner, definer, grantees)
      join pg_catalog.pg_proc p on p.oid = e.name::regprocedure
  loop
    if v_fn.definer <> v_fn.expected_definer or v_fn.owner <> v_fn.expected_owner
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.grantees is distinct from v_fn.expected_grantees then
      raise exception 'T16 0447: % is not the function of modele §1 to §3 (%, %)', v_fn.name,
        v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- 03 C(50): the opening writes neither matching nor billing, nor the reveal
  if exists (select 1 from pg_catalog.pg_proc p
              where p.oid in ('messaging.open_direct(text,uuid)'::regprocedure,
                              'messaging.take_direct_exchange(uuid)'::regprocedure)
                and (p.prosrc ~* '(insert\s+into|update|delete\s+from)\s+(matching|billing)\.'
                     or p.prosrc ~* 'identity_revealed_at'
                     or p.prosrc ~* '''subject''')) then
    raise exception 'T16 0447: a door of the direct exchange writes matching, billing, the reveal or '
                    'journals the subject';
  end if;

  -- the catalogue of modele §1, §2
  if (select pg_catalog.count(*) from audit.event_types t
       where t.code in ('conversation.direct_opened', 'conversation.direct_taken')
         and t.subject_type = 'conversation' and t.is_active) <> 2
     or not exists (select 1 from backoffice.queues q
                     where q.code = 'direct_unassigned' and not q.has_lock
                       and q.handled_by_roles = array['agent', 'admin']::identity.account_role[])
     or not exists (select 1 from backoffice.sla_policies s
                     where s.queue_code = 'direct_unassigned' and s.target_claim_minutes = 240
                       and s.target_decision_minutes = 480 and s.is_provisional)
     or not exists (select 1 from backoffice.alert_definitions d
                     where d.code = 'AL77' and d.nature = 'etat'
                       and d.threshold_value = '{"after_months": 12}'::jsonb) then
    raise exception 'T16 0447: the catalogue of queue 16, AL77 or the two events is not that of modele';
  end if;

  -- no owner left with CREATE; no BYPASSRLS nor SUPERUSER
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'messaging', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_read_definer', 'messaging', 'CREATE') then
    raise exception 'T16 0447: an owner kept CREATE on messaging';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname in ('influx_intro_owner', 'influx_read_definer')
                and (r.rolbypassrls or r.rolsuper)) then
    raise exception 'T16 0447: an owner holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
