-- =============================================================================
-- 0451_messaging_recaps.sql
-- L4J line 05 (jalons/l4j/05.md; l4j/modele.md §7; 04 §5.7.2 (3); 03 C(52); 12 RG156 to RG161, CA88, CA89;
-- 18 TB5).
--
-- The agreement recap, proposed by an agent and agreed by each party. An active agent participant proposes,
-- in the common thread of a conversation of kind introduction, open or active, a recap of four texts
-- (deliverables and schedule required; validation, usage rights; 500 characters at most each). A recap is
-- never modified: the next one replaces it (in force = the highest seq of the conversation), the old one stays
-- readable and receives no more agreement. Each party inserts ITS agreement, once, on the recap in force; an
-- agent never (no EXECUTE, and the trigger refuses a role that is not the session's). The second agreement
-- writes recap.agreed, once, under the lock of the conversation's recaps. Neither the state of the thread nor
-- that of the deal changes (RG26, RG160): no door nor trigger here writes messaging.conversations, matching
-- nor billing. No amount column, no link with billing; a field holding an amount of the rule amt-1 (0450) is
-- refused, nothing written (RG157, CA88). A contact detail in a field is refused by apps/api alone
-- (EC-L4J-A-4, line 07).
--
-- Signalled I-4 (modele §8): two append-only tables under forced RLS, without any right for a human role
-- (restrictive wall), read and written by influx_intro_owner alone under seven policies; one policy of
-- influx_intro_owner on campaigns.campaign_published_snapshots (an internal session reads the published
-- version for the prefill); four trigger functions (invoker); five SECURITY DEFINER doors; two codes of
-- audit.event_types (recap.proposed, recap.agreed).
--
-- 1. The catalogue: recap.proposed, recap.agreed (audit.event_types, subject recap).
-- 2. messaging.recaps and messaging.recap_agreements (04 §5.7.2 (3)), append-only.
-- 3. The triggers: the guard of a proposal (kind, state, proposer, no amount, seq under lock), its card and
--    register; the guard of an agreement (its own role, the recap in force, the state, under the same lock),
--    the card and the register of the second.
-- 4. The rights of influx_intro_owner (policies, column grants), the wall for the human roles.
-- 5. The doors: propose_recap, agree_recap, read_my_recaps, read_agent_recaps, recap_prefill.
-- 6. End-state assertions (T16).
--
-- Errors: 22023 recap_invalid, amount_forbidden, recap_not_applicable, channel_required; 42501 forbidden,
-- conversation_not_found, account_suspended, read_log_required; P0002 not_found; 55000 not_participant,
-- conversation_paused, conversation_not_writable, pair_blocked, recap_replaced, already_agreed.
--
-- Micro-gaps:
--   EC-L4J-05-1  the lock of modele §7 (FOR UPDATE of the recap row) is a transaction-level advisory lock per
--                conversation (the pattern of 0416 and 0436): a row lock needs an UPDATE right on an
--                append-only table, and the advisory lock also serialises a proposal with an agreement, so
--                that an agreement never lands on a recap replaced in the same instant.
--   EC-L4J-05-2  agree_recap takes (conversation, recap_seq): the card recap.proposed carries the seq, never
--                an identifier (EC-L4F-01-7), and a member reads no recap identifier.
--   EC-L4J-05-3  the texts are stored trimmed; an optional text empty once trimmed is NULL; a required one
--                empty, or any above 500 characters: 22023 recap_invalid.
--   EC-L4J-05-4  a party agrees while its account is active, the pair not blocked (the common channel is closed
--                to it, 0405), the thread open or active (RG160); an agent proposes despite a block (RG18).
--   EC-L4J-05-5  the prefill reads the campaign's published snapshot (what the parties saw), never its draft;
--                no campaign or no snapshot: one row of NULLs.
--
-- ROLLBACK: drop the five doors of 5; drop the policy campaign_published_snapshots_intro_owner_internal_select;
-- drop tables messaging.recap_agreements and messaging.recaps (their triggers with them) and the four
-- trigger functions; the two event types stay (append-only register).
-- =============================================================================

-- 1. The catalogue (modele §7; 12 RG160) ---------------------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('recap.proposed', 'messaging', 'recap', 'info', 'exported'),
  ('recap.agreed',   'messaging', 'recap', 'info', 'exported')
on conflict (code) do nothing;

-- 2. The tables (04 §5.7.2 (3)) ------------------------------------------------------------------------------

create table if not exists messaging.recaps (
  id                      uuid         not null default gen_random_uuid() primary key,
  conversation_id         uuid         not null references messaging.conversations (id),
  seq                     integer      not null,
  proposed_by_account_id  uuid         not null references identity.accounts (id),
  deliverables            text         not null,
  schedule                text         not null,
  validation              text,
  usage_rights            text,
  created_at              timestamptz  not null default now(),

  -- in force = the highest seq of the conversation; no « replaced » column to keep (04)
  constraint recaps_seq_unique unique (conversation_id, seq),
  constraint recaps_seq check (seq >= 1),
  -- 12 RG156: 500 characters at most each, the two required ones not blank (EC-L4J-05-3)
  constraint recaps_deliverables
    check (pg_catalog.char_length(deliverables) <= 500
           and pg_catalog.char_length(pg_catalog.btrim(deliverables)) >= 1),
  constraint recaps_schedule
    check (pg_catalog.char_length(schedule) <= 500
           and pg_catalog.char_length(pg_catalog.btrim(schedule)) >= 1),
  constraint recaps_validation
    check (validation is null
           or (pg_catalog.char_length(validation) <= 500
               and pg_catalog.char_length(pg_catalog.btrim(validation)) >= 1)),
  constraint recaps_usage_rights
    check (usage_rights is null
           or (pg_catalog.char_length(usage_rights) <= 500
               and pg_catalog.char_length(pg_catalog.btrim(usage_rights)) >= 1))
);

comment on table messaging.recaps is
  '0451 (04 §5.7.2 (3); 12 RG156 to RG161; 03 C(52)): a recap of a conversation of kind introduction, '
  'proposed by an active agent participant in the common thread, open or active. APPEND-ONLY: never '
  'modified; the next one replaces it (in force = the highest seq). No amount column and no link with '
  'billing (RG157, RG160); a field holding an amount of amt-1 is refused (22023 amount_forbidden). The doors '
  'of influx_intro_owner alone; no right for a human role.';
comment on column messaging.recaps.seq is
  'The rank of the recap in its conversation, given by the trigger under the lock of the conversation''s '
  'recaps (1, 2, ...); the highest is in force.';

create table if not exists messaging.recap_agreements (
  recap_id          uuid         not null references messaging.recaps (id),
  participant_role  messaging.participant_role not null,
  account_id        uuid         not null references identity.accounts (id),
  agreed_at         timestamptz  not null default now(),

  -- 04: one agreement per role and recap, never an agent's (12 RG158)
  constraint recap_agreements_pkey primary key (recap_id, participant_role),
  constraint recap_agreements_party check (participant_role in ('advertiser', 'creator'))
);

comment on table messaging.recap_agreements is
  '0451 (04 §5.7.2 (3); 12 RG158, RG160; 18 TB5): the agreement of one party (« Je suis d''accord ») on a '
  'recap, once, dated; never withdrawn. APPEND-ONLY. A party inserts its own role alone, on the recap in '
  'force of a thread open or active; an agent never. The second agreement writes recap.agreed, once. The '
  'doors of influx_intro_owner alone; no right for a human role.';

do $$
declare
  v_table  text;
begin
  foreach v_table in array array['messaging.recaps', 'messaging.recap_agreements'] loop
    execute format('drop trigger if exists %I on %s',
                   pg_catalog.split_part(v_table, '.', 2) || '_append_only', v_table);
    execute format('create trigger %I before update or delete on %s '
                   'for each row execute function influx.assert_append_only()',
                   pg_catalog.split_part(v_table, '.', 2) || '_append_only', v_table);
    execute format('drop trigger if exists %I on %s',
                   pg_catalog.split_part(v_table, '.', 2) || '_no_truncate', v_table);
    execute format('create trigger %I before truncate on %s '
                   'for each statement execute function influx.assert_append_only()',
                   pg_catalog.split_part(v_table, '.', 2) || '_no_truncate', v_table);
  end loop;
end
$$;

-- 3. The rights of influx_intro_owner, the wall for the human roles (4 of the header) ---------------------

alter table messaging.recaps enable row level security;
alter table messaging.recaps force row level security;
alter table messaging.recap_agreements enable row level security;
alter table messaging.recap_agreements force row level security;
revoke all on messaging.recaps, messaging.recap_agreements
  from public, anon, authenticated, service_role, influx_app, influx_advertiser, influx_creator,
       influx_agent, influx_admin, influx_worker, influx_intro_owner;

do $$
declare
  v_table  text;
begin
  foreach v_table in array array['messaging.recaps', 'messaging.recap_agreements'] loop
    execute format('drop policy if exists %I on %s',
                   pg_catalog.split_part(v_table, '.', 2) || '_no_human_access', v_table);
    execute format('create policy %I on %s as restrictive for all '
                   'to influx_advertiser, influx_creator, influx_agent, influx_admin '
                   'using (false) with check (false)',
                   pg_catalog.split_part(v_table, '.', 2) || '_no_human_access', v_table);
  end loop;
end
$$;

-- the seq is given by the trigger; never a right to update nor delete
grant select (id, conversation_id, seq, proposed_by_account_id, deliverables, schedule, validation,
              usage_rights, created_at),
      insert (conversation_id, proposed_by_account_id, deliverables, schedule, validation, usage_rights)
   on messaging.recaps to influx_intro_owner;
grant select (recap_id, participant_role, account_id, agreed_at),
      insert (recap_id, participant_role, account_id)
   on messaging.recap_agreements to influx_intro_owner;

-- 3.1 an internal session (agent or administrator in aal2) reads every recap and agreement; a party those of
--     its conversations
drop policy if exists recaps_intro_owner_internal_select on messaging.recaps;
create policy recaps_intro_owner_internal_select on messaging.recaps
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin') and (select influx.has_aal2()));
drop policy if exists recaps_intro_owner_party_select on messaging.recaps;
create policy recaps_intro_owner_party_select on messaging.recaps
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('advertiser', 'creator')
         and exists (select 1 from messaging.conversation_participants p
                      where p.conversation_id = recaps.conversation_id
                        and p.account_id = (select influx.current_account_id())
                        and p.participant_role::text = (select influx.current_account_role())::text));
-- 3.2 the proposal: the session itself, an active agent participant in aal2
drop policy if exists recaps_intro_owner_agent_insert on messaging.recaps;
create policy recaps_intro_owner_agent_insert on messaging.recaps
  for insert to influx_intro_owner
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and proposed_by_account_id = (select influx.current_account_id())
              and exists (select 1 from messaging.conversation_participants p
                           where p.conversation_id = recaps.conversation_id
                             and p.account_id = (select influx.current_account_id())
                             and p.participant_role = 'agent'
                             and p.left_at is null));

drop policy if exists recap_agreements_intro_owner_internal_select on messaging.recap_agreements;
create policy recap_agreements_intro_owner_internal_select on messaging.recap_agreements
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin') and (select influx.has_aal2()));
drop policy if exists recap_agreements_intro_owner_party_select on messaging.recap_agreements;
create policy recap_agreements_intro_owner_party_select on messaging.recap_agreements
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('advertiser', 'creator')
         and exists (select 1
                       from messaging.recaps r
                       join messaging.conversation_participants p on p.conversation_id = r.conversation_id
                      where r.id = recap_agreements.recap_id
                        and p.account_id = (select influx.current_account_id())
                        and p.participant_role::text = (select influx.current_account_role())::text));
-- 3.3 the agreement: the session itself, in ITS role, an active party of the conversation (12 RG158)
drop policy if exists recap_agreements_intro_owner_party_insert on messaging.recap_agreements;
create policy recap_agreements_intro_owner_party_insert on messaging.recap_agreements
  for insert to influx_intro_owner
  with check ((select influx.current_account_role()) in ('advertiser', 'creator')
              and account_id = (select influx.current_account_id())
              and participant_role::text = (select influx.current_account_role())::text
              and exists (select 1
                            from messaging.recaps r
                            join messaging.conversation_participants p
                              on p.conversation_id = r.conversation_id
                           where r.id = recap_agreements.recap_id
                             and p.account_id = (select influx.current_account_id())
                             and p.participant_role = recap_agreements.participant_role
                             and p.left_at is null));

-- 3.4 the published version of a campaign, read by an internal session for the prefill (EC-L4J-05-5)
drop policy if exists campaign_published_snapshots_intro_owner_internal_select
  on campaigns.campaign_published_snapshots;
create policy campaign_published_snapshots_intro_owner_internal_select
  on campaigns.campaign_published_snapshots
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin') and (select influx.has_aal2()));

-- 4. The lock and the doors, created as influx_intro_owner (03 P7 rule 5) ---------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

-- 4.1 the lock of a conversation's recaps: proposals and agreements one at a time (EC-L4J-05-1)
create or replace function messaging.lock_conversation_recaps(p_conversation_id uuid)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  select pg_catalog.pg_advisory_xact_lock(
           pg_catalog.hashtextextended('messaging.recaps:' || p_conversation_id::text, 0))
$$;

comment on function messaging.lock_conversation_recaps(uuid) is
  '0451 (l4j/modele.md §7; EC-L4J-05-1): the transaction-level advisory lock of the recaps of one '
  'conversation, taken by every proposal and every agreement before it reads the recap in force. SECURITY '
  'INVOKER owned by influx_intro_owner; called by its triggers and doors alone.';

revoke all on function messaging.lock_conversation_recaps(uuid)
  from public, anon, authenticated, service_role;

-- 4.6 the proposal (modele §7; 12 RG156, RG157)
create or replace function messaging.propose_recap(
  p_conversation_id  uuid,
  p_deliverables     text,
  p_schedule         text,
  p_validation       text default null,
  p_usage_rights     text default null)
returns table (
  recap_seq    integer,
  proposed_at  timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role          identity.account_role := messaging.require_internal_session();
  v_caller        uuid := influx.current_account_id();
  v_deliverables  text := pg_catalog.btrim(p_deliverables);
  v_schedule      text := pg_catalog.btrim(p_schedule);
  v_validation    text := nullif(pg_catalog.btrim(p_validation), '');
  v_usage_rights  text := nullif(pg_catalog.btrim(p_usage_rights), '');
  v_seq           integer;
  v_at            timestamptz;
begin
  -- EC-L4J-05-3: two required texts, four of 500 characters at most
  if coalesce(v_deliverables, '') = '' or coalesce(v_schedule, '') = ''
     or pg_catalog.char_length(v_deliverables) > 500 or pg_catalog.char_length(v_schedule) > 500
     or pg_catalog.char_length(coalesce(v_validation, '')) > 500
     or pg_catalog.char_length(coalesce(v_usage_rights, '')) > 500 then
    raise exception 'recap_invalid' using errcode = 'invalid_parameter_value', detail = 'recap_invalid';
  end if;

  -- the trigger of 4.2 says who, where and when, refuses an amount, and ranks the recap
  insert into messaging.recaps
    (conversation_id, proposed_by_account_id, deliverables, schedule, validation, usage_rights)
  values (p_conversation_id, v_caller, v_deliverables, v_schedule, v_validation, v_usage_rights)
  returning seq, created_at into v_seq, v_at;

  return query select v_seq, v_at;
end
$$;

comment on function messaging.propose_recap(uuid, text, text, text, text) is
  '0451 (l4j/modele.md §7; 12 RG156, RG157, RG160; CA88): an active agent participant (agent or '
  'administrator in aal2; 42501 forbidden, 55000 not_participant) proposes a recap in the common thread of '
  'a conversation of kind introduction (22023 recap_not_applicable, P0002 not_found) open or active (55000 '
  'conversation_paused, conversation_not_writable): deliverables and schedule required, validation and '
  'usage rights optional, trimmed, 500 characters at most (22023 recap_invalid); a field holding an amount '
  'of amt-1: 22023 amount_forbidden, nothing written. Serves its rank and date; writes recap.proposed (card '
  'and register, 4.3). SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent and influx_admin.';

revoke all on function messaging.propose_recap(uuid, text, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function messaging.propose_recap(uuid, text, text, text, text)
  to influx_agent, influx_admin;

-- 4.7 the agreement of a party (modele §7; 12 RG158 to RG160; 18 TB5)
create or replace function messaging.agree_recap(
  p_conversation_id  uuid,
  p_recap_seq        integer)
returns table (
  recap_seq         integer,
  participant_role  messaging.participant_role,
  agreed_at         timestamptz,
  agreed_by_both    boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side          messaging.participant_role := messaging.require_member_side();
  v_caller        uuid := influx.current_account_id();
  v_introduction  uuid;
  v_status        identity.account_status;
  v_recap         uuid;
  v_at            timestamptz;
begin
  -- the session's own conversation of kind introduction, read in common (a direct exchange has none)
  v_introduction := messaging.require_member_conversation(p_conversation_id, 'common');
  if v_introduction is null
     or not exists (select 1 from messaging.conversation_participants p
                     where p.conversation_id = p_conversation_id
                       and p.account_id = v_caller
                       and p.participant_role = v_side
                       and p.left_at is null) then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'conversation_not_found';
  end if;
  select a.status into v_status from identity.accounts a where a.id = v_caller;
  if v_status is distinct from 'active' then
    raise exception 'account_suspended'
      using errcode = 'insufficient_privilege', detail = 'account_suspended';
  end if;

  perform messaging.lock_conversation_recaps(p_conversation_id);

  select r.id into v_recap
    from messaging.recaps r
   where r.conversation_id = p_conversation_id and r.seq = p_recap_seq;
  if v_recap is null then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  -- EC-L4J-05-4: the block closes the common channel to the parties (0405)
  if exists (select 1
               from matching.introductions i
               join matching.party_blocks b
                 on b.advertiser_account_id = i.advertiser_account_id
                and b.creator_account_id = i.creator_account_id
                and b.lifted_at is null
              where i.id = v_introduction) then
    raise exception 'pair_blocked'
      using errcode = 'object_not_in_prerequisite_state', detail = 'pair_blocked';
  end if;

  -- the trigger of 4.4 refuses a replaced recap, a paused or closed thread, a second agreement; 4.5
  -- writes recap.agreed at the second
  begin
    insert into messaging.recap_agreements (recap_id, participant_role, account_id)
    values (v_recap, v_side, v_caller)
    returning agreed_at into v_at;
  exception when unique_violation then
    raise exception 'already_agreed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_agreed';
  end;

  return query
    select p_recap_seq, v_side, v_at,
           (select pg_catalog.count(*) from messaging.recap_agreements a where a.recap_id = v_recap) = 2;
end
$$;

comment on function messaging.agree_recap(uuid, integer) is
  '0451 (l4j/modele.md §7; 12 RG158 to RG160; 18 TB5; CA89): a party of a conversation of kind '
  'introduction (42501 conversation_not_found otherwise, a direct exchange included; account_suspended) '
  'gives ITS agreement on the recap of rank p_recap_seq (P0002 not_found), under the lock of the '
  'conversation''s recaps: the recap in force (55000 recap_replaced), the thread open or active (55000 '
  'conversation_paused, conversation_not_writable), the pair not blocked (55000 pair_blocked), once (55000 '
  'already_agreed). The second agreement writes recap.agreed, once. Neither the thread nor the deal '
  'changes. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_advertiser '
  'and influx_creator; never an agent.';

revoke all on function messaging.agree_recap(uuid, integer) from public, anon, authenticated, service_role;
grant execute on function messaging.agree_recap(uuid, integer) to influx_advertiser, influx_creator;

-- 4.8 the recaps of a conversation as a party reads them: the history, the one in force first, the agreement
--     of each, never an identifier
create or replace function messaging.read_my_recaps(p_conversation_id uuid)
returns table (
  recap_seq               integer,
  in_force                boolean,
  deliverables            text,
  schedule                text,
  validation              text,
  usage_rights            text,
  proposed_by_first_name  text,
  proposed_at             timestamptz,
  advertiser_agreed_at    timestamptz,
  creator_agreed_at       timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side          messaging.participant_role := messaging.require_member_side();
  v_introduction  uuid;
begin
  v_introduction := messaging.require_member_conversation(p_conversation_id, 'common');
  if v_introduction is null then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'conversation_not_found';
  end if;

  return query
    select r.seq,
           r.seq = pg_catalog.max(r.seq) over (),
           r.deliverables, r.schedule, r.validation, r.usage_rights,
           messaging.member_agent_first_name(r.proposed_by_account_id),
           r.created_at,
           (select a.agreed_at from messaging.recap_agreements a
             where a.recap_id = r.id and a.participant_role = 'advertiser'),
           (select a.agreed_at from messaging.recap_agreements a
             where a.recap_id = r.id and a.participant_role = 'creator')
      from messaging.recaps r
     where r.conversation_id = p_conversation_id
     order by r.seq desc;
end
$$;

comment on function messaging.read_my_recaps(uuid) is
  '0451 (l4j/modele.md §7; 12 RG158, RG159): the recaps of a conversation of kind introduction where the '
  'session is a party (42501 conversation_not_found otherwise, a direct exchange included), by rank '
  'descending: in force or replaced, the four texts, the proposing agent''s first name, the date, the '
  'agreement of each party. Never an identifier. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_advertiser and influx_creator.';

revoke all on function messaging.read_my_recaps(uuid) from public, anon, authenticated, service_role;
grant execute on function messaging.read_my_recaps(uuid) to influx_advertiser, influx_creator;

-- 4.9 the recaps of a conversation as an agent reads them: a participant, or a non-participant under his
--     logged read of the common thread (L4G, 0445)
create or replace function messaging.read_agent_recaps(
  p_conversation_id  uuid,
  p_read_session_id  uuid default null)
returns table (
  recap_seq               integer,
  in_force                boolean,
  deliverables            text,
  schedule                text,
  validation              text,
  usage_rights            text,
  proposed_by_account_id  uuid,
  proposed_by_first_name  text,
  proposed_at             timestamptz,
  advertiser_agreed_at    timestamptz,
  creator_agreed_at       timestamptz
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
  v_agents  uuid[];
begin
  if not exists (select 1 from messaging.conversations c
                  where c.id = p_conversation_id and c.kind = 'introduction') then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = v_caller
                    and p.participant_role = 'agent'
                    and p.left_at is null)
     and (p_read_session_id is null
          or messaging.agent_read_reason(p_conversation_id, 'common', p_read_session_id) is null)
  then
    raise exception 'read_log_required'
      using errcode = 'insufficient_privilege', detail = 'read_log_required';
  end if;

  select coalesce(pg_catalog.array_agg(distinct r.proposed_by_account_id), '{}') into v_agents
    from messaging.recaps r
   where r.conversation_id = p_conversation_id;

  return query
    select r.seq,
           r.seq = pg_catalog.max(r.seq) over (),
           r.deliverables, r.schedule, r.validation, r.usage_rights,
           r.proposed_by_account_id, n.first_name, r.created_at,
           (select a.agreed_at from messaging.recap_agreements a
             where a.recap_id = r.id and a.participant_role = 'advertiser'),
           (select a.agreed_at from messaging.recap_agreements a
             where a.recap_id = r.id and a.participant_role = 'creator')
      from messaging.recaps r
      left join messaging.agent_first_names(v_agents) n on n.account_id = r.proposed_by_account_id
     where r.conversation_id = p_conversation_id
     order by r.seq desc;
end
$$;

comment on function messaging.read_agent_recaps(uuid, uuid) is
  '0451 (l4j/modele.md §7; 12 RG158, RG159): the recaps of a conversation of kind introduction (P0002 '
  'not_found) for an internal session: an active agent participant, or a non-participant with a logged '
  'read of its common thread in p_read_session_id (42501 read_log_required); by rank descending, in force or '
  'replaced, the four texts, the proposing agent and his first name, the date, the agreement of each party. '
  'Writes nothing (the read was logged by L4G). SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_agent and influx_admin.';

revoke all on function messaging.read_agent_recaps(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function messaging.read_agent_recaps(uuid, uuid) to influx_agent, influx_admin;

-- 4.10 the prefill of a proposal: the deliverables, dates, review delay and usage rights of the campaign's
--      published version; never a budget nor a currency (D48, D78; EC-L4J-05-5)
create or replace function messaging.recap_prefill(p_conversation_id uuid)
returns table (
  deliverables                  jsonb,
  content_due_on                text,
  starts_on                     text,
  ends_on                       text,
  content_review_delay          text,
  usage_rights_code             text,
  usage_rights_duration         text,
  usage_rights_territory_scope  text,
  usage_rights_territories      jsonb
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
  v_payload  jsonb;
begin
  if not exists (select 1 from messaging.conversations c
                  where c.id = p_conversation_id and c.kind = 'introduction') then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = v_caller
                    and p.participant_role = 'agent'
                    and p.left_at is null) then
    raise exception 'not_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_participant';
  end if;

  select s.payload into v_payload
    from messaging.conversations c
    join matching.introductions i on i.id = c.introduction_id
    join campaigns.campaigns k on k.id = i.campaign_id
    join campaigns.campaign_published_snapshots s on s.id = k.current_snapshot_id
   where c.id = p_conversation_id;

  -- a closed list of keys, each of its own type; nothing else of the payload leaves
  return query
    select (select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                     'networkCode', d.value ->> 'networkCode',
                     'formatCode', d.value ->> 'formatCode',
                     'quantity', case when pg_catalog.jsonb_typeof(d.value -> 'quantity') = 'number'
                                      then d.value -> 'quantity' end)
                   order by d.ordinality)
              from pg_catalog.jsonb_array_elements(
                     case when pg_catalog.jsonb_typeof(v_payload -> 'deliverables') = 'array'
                          then v_payload -> 'deliverables' else '[]'::jsonb end)
                   with ordinality as d (value, ordinality)
             where pg_catalog.jsonb_typeof(d.value) = 'object'),
           v_payload ->> 'contentDueOn',
           v_payload ->> 'startsOn',
           v_payload ->> 'endsOn',
           v_payload ->> 'contentReviewDelay',
           v_payload ->> 'usageRights',
           v_payload ->> 'usageRightsDuration',
           v_payload ->> 'usageRightsTerritoryScope',
           (select pg_catalog.jsonb_agg(t.value order by t.ordinality)
              from pg_catalog.jsonb_array_elements(
                     case when pg_catalog.jsonb_typeof(v_payload -> 'usageRightsTerritories') = 'array'
                          then v_payload -> 'usageRightsTerritories' else '[]'::jsonb end)
                   with ordinality as t (value, ordinality)
             where pg_catalog.jsonb_typeof(t.value) = 'string');
end
$$;

comment on function messaging.recap_prefill(uuid) is
  '0451 (l4j/modele.md §7; 12 RG156; D48, D78; EC-L4J-05-5): for an active agent participant (agent or '
  'administrator in aal2; 42501 forbidden, 55000 not_participant) of a conversation of kind introduction '
  '(P0002 not_found), the prefill of a recap from the published version of its campaign: deliverables '
  '(network, format, quantity), content due date, start and end dates, review delay, usage rights, their '
  'duration, scope and territories. Never a budget, an amount nor a currency. No campaign or no snapshot: '
  'one row of NULLs. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent and influx_admin.';

revoke all on function messaging.recap_prefill(uuid) from public, anon, authenticated, service_role;
grant execute on function messaging.recap_prefill(uuid) to influx_agent, influx_admin;

reset role;
revoke create on schema messaging from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- the four trigger functions, owned by the owner of the tables (the pattern of 0444, 0445): SECURITY
-- INVOKER, they run as the door that writes (influx_intro_owner)

-- 4.2 the guard of a proposal (BEFORE INSERT on recaps)
create or replace function messaging.guard_recap_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kind   messaging.conversation_kind;
  v_state  messaging.conversation_state;
begin
  -- the proposer is the session, an agent or an administrator in aal2, an active agent participant
  if new.proposed_by_account_id is distinct from influx.current_account_id()
     or influx.current_account_role()::text not in ('agent', 'admin')
     or not influx.has_aal2() then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;

  perform messaging.lock_conversation_recaps(new.conversation_id);

  select c.kind, c.state into v_kind, v_state
    from messaging.conversations c
   where c.id = new.conversation_id;
  if v_kind is null then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  -- 12 RG156: never in an aparté nor a direct exchange (04: by trigger)
  if v_kind <> 'introduction' then
    raise exception 'recap_not_applicable'
      using errcode = 'invalid_parameter_value', detail = 'recap_not_applicable';
  end if;
  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = new.conversation_id
                    and p.account_id = new.proposed_by_account_id
                    and p.participant_role = 'agent'
                    and p.left_at is null) then
    raise exception 'not_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_participant';
  end if;
  if v_state = 'paused' then
    raise exception 'conversation_paused'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_paused';
  end if;
  if v_state not in ('open', 'active') then
    raise exception 'conversation_not_writable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_not_writable';
  end if;

  -- 12 RG157, CA88: no amount, the rule amt-1 of 0450 (nothing is written)
  if pg_catalog.cardinality(messaging.extract_amounts(new.deliverables)) > 0
     or pg_catalog.cardinality(messaging.extract_amounts(new.schedule)) > 0
     or pg_catalog.cardinality(messaging.extract_amounts(new.validation)) > 0
     or pg_catalog.cardinality(messaging.extract_amounts(new.usage_rights)) > 0 then
    raise exception 'amount_forbidden'
      using errcode = 'invalid_parameter_value', detail = 'amount_forbidden';
  end if;

  -- the rank and the date belong to the base
  select coalesce(pg_catalog.max(r.seq), 0) + 1 into new.seq
    from messaging.recaps r
   where r.conversation_id = new.conversation_id;
  new.created_at := pg_catalog.now();
  return new;
end
$$;

comment on function messaging.guard_recap_insert() is
  '0451 (04 §5.7.2 (3); 12 RG156, RG157): BEFORE INSERT on messaging.recaps. The proposer is the session, '
  'an agent or administrator in aal2 (42501 forbidden), an active agent participant (55000 '
  'not_participant) of a conversation of kind introduction (22023 recap_not_applicable, P0002 not_found) '
  'open or active (55000 conversation_paused, conversation_not_writable); no field holds an amount of amt-1 '
  '(22023 amount_forbidden). Under the lock of the conversation''s recaps, gives seq (the highest + 1) and '
  'created_at. SECURITY INVOKER owned by the owner of the table, run as the writing door; '
  'executed by nobody.';

revoke all on function messaging.guard_recap_insert() from public, anon, authenticated, service_role;

-- 4.3 the card and the register of a proposal (AFTER INSERT on recaps)
create or replace function messaging.on_recap_inserted()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- 12 RG160: recap.proposed in the common thread; the parties read the agent's first name and the
  -- rank (member_system_params, 0433), never an identifier
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), new.conversation_id, 'common', 'system', 'recap.proposed',
          pg_catalog.jsonb_build_object('agent_id', new.proposed_by_account_id, 'recap_seq', new.seq));
  -- the register, without any content
  perform audit.append('recap.proposed', 'recap', new.id,
                       pg_catalog.jsonb_build_object('conversation_id', new.conversation_id,
                                                     'recap_seq', new.seq));
  return null;
end
$$;

comment on function messaging.on_recap_inserted() is
  '0451 (12 RG160; modele §7): AFTER INSERT on messaging.recaps. The system message recap.proposed '
  '{agent_id, recap_seq} in the common thread, then recap.proposed {conversation_id, recap_seq} in the '
  'register; never a text of the recap. SECURITY INVOKER owned by the owner of the table, run as the writing door; '
  'executed by nobody.';

revoke all on function messaging.on_recap_inserted() from public, anon, authenticated, service_role;

-- 4.4 the guard of an agreement (BEFORE INSERT on recap_agreements)
create or replace function messaging.guard_recap_agreement_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_recap  record;
  v_state  messaging.conversation_state;
begin
  -- 12 RG158: a party gives ITS agreement, as itself; an agent never
  if new.participant_role is null or new.participant_role not in ('advertiser', 'creator')
     or new.account_id is distinct from influx.current_account_id()
     or influx.current_account_role()::text is distinct from new.participant_role::text then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;

  select r.conversation_id, r.seq into v_recap
    from messaging.recaps r
   where r.id = new.recap_id;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;

  perform messaging.lock_conversation_recaps(v_recap.conversation_id);

  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = v_recap.conversation_id
                    and p.account_id = new.account_id
                    and p.participant_role = new.participant_role
                    and p.left_at is null) then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'conversation_not_found';
  end if;
  -- 12 RG159: a replaced recap receives no more agreement
  if exists (select 1 from messaging.recaps r
              where r.conversation_id = v_recap.conversation_id and r.seq > v_recap.seq) then
    raise exception 'recap_replaced'
      using errcode = 'object_not_in_prerequisite_state', detail = 'recap_replaced';
  end if;
  -- 12 RG160: a thread paused or closed takes no agreement
  select c.state into v_state from messaging.conversations c where c.id = v_recap.conversation_id;
  if v_state = 'paused' then
    raise exception 'conversation_paused'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_paused';
  end if;
  if v_state is distinct from 'open' and v_state is distinct from 'active' then
    raise exception 'conversation_not_writable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_not_writable';
  end if;
  if exists (select 1 from messaging.recap_agreements a
              where a.recap_id = new.recap_id and a.participant_role = new.participant_role) then
    raise exception 'already_agreed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_agreed';
  end if;

  new.agreed_at := pg_catalog.now();
  return new;
end
$$;

comment on function messaging.guard_recap_agreement_insert() is
  '0451 (04 §5.7.2 (3); 12 RG158 to RG160; 18 TB5): BEFORE INSERT on messaging.recap_agreements. The '
  'agreement is the session''s own, in its own role, a party (42501 forbidden: another role, another '
  'account, an agent), an active participant of the conversation (42501 conversation_not_found); under '
  'the lock of the conversation''s recaps, on the recap in force (55000 recap_replaced) of a thread open or '
  'active (55000 conversation_paused, conversation_not_writable), once (55000 already_agreed); agreed_at by '
  'the base. SECURITY INVOKER owned by the owner of the table, run as the writing door; '
  'executed by nobody.';

revoke all on function messaging.guard_recap_agreement_insert()
  from public, anon, authenticated, service_role;

-- 4.5 the second agreement: recap.agreed, once (AFTER INSERT on recap_agreements)
create or replace function messaging.on_recap_agreement_inserted()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_recap  record;
begin
  -- the lock of 4.4 is held: the count sees the other party's committed agreement
  if (select pg_catalog.count(*) from messaging.recap_agreements a where a.recap_id = new.recap_id) < 2 then
    return null;
  end if;
  select r.conversation_id, r.seq into v_recap from messaging.recaps r where r.id = new.recap_id;
  -- 12 RG160: the card and the register; neither the thread's state nor the deal's change (RG26)
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), v_recap.conversation_id, 'common', 'system', 'recap.agreed',
          pg_catalog.jsonb_build_object('recap_seq', v_recap.seq));
  perform audit.append('recap.agreed', 'recap', new.recap_id,
                       pg_catalog.jsonb_build_object('conversation_id', v_recap.conversation_id,
                                                     'recap_seq', v_recap.seq));
  return null;
end
$$;

comment on function messaging.on_recap_agreement_inserted() is
  '0451 (04 §5.7.2 (3); 12 RG160; CA89): AFTER INSERT on messaging.recap_agreements. At the second '
  'agreement of a recap, under the lock of 4.4: the system message recap.agreed {recap_seq} in the common '
  'thread and recap.agreed {conversation_id, recap_seq} in the register, once. Writes neither the '
  'conversation nor the deal. SECURITY INVOKER owned by the owner of the table, run as the writing door; '
  'executed by nobody.';

revoke all on function messaging.on_recap_agreement_inserted()
  from public, anon, authenticated, service_role;

-- the triggers, created by the owner of the tables
drop trigger if exists recaps_guard_insert on messaging.recaps;
create trigger recaps_guard_insert
  before insert on messaging.recaps
  for each row execute function messaging.guard_recap_insert();
drop trigger if exists recaps_after_insert on messaging.recaps;
create trigger recaps_after_insert
  after insert on messaging.recaps
  for each row execute function messaging.on_recap_inserted();
drop trigger if exists recap_agreements_guard_insert on messaging.recap_agreements;
create trigger recap_agreements_guard_insert
  before insert on messaging.recap_agreements
  for each row execute function messaging.guard_recap_agreement_insert();
drop trigger if exists recap_agreements_after_insert on messaging.recap_agreements;
create trigger recap_agreements_after_insert
  after insert on messaging.recap_agreements
  for each row execute function messaging.on_recap_agreement_inserted();

-- 6. End-state assertions (T16) ------------------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  v_fn       record;
begin
  -- the doors and the triggers: owner, definer, empty search_path, no dynamic SQL, exact grantees, and
  -- none writes the conversation, matching nor billing (12 RG26, RG160)
  for v_fn in
    select f.signature, f.definer, f.grantees, p.prosecdef,
           coalesce(f.owner, (select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c
                               where c.oid = 'messaging.recaps'::regclass)) as expected_owner, p.proconfig, p.prosrc,
           pg_catalog.pg_get_userbyid(p.proowner) as owner,
           coalesce((select pg_catalog.string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                                  order by pg_catalog.pg_get_userbyid(a.grantee))
                       from pg_catalog.aclexplode(coalesce(p.proacl,
                                                           pg_catalog.acldefault('f', p.proowner))) a
                      where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '') as actual
      from (values
        ('messaging.lock_conversation_recaps(uuid)', false, '', 'influx_intro_owner'),
        ('messaging.guard_recap_insert()', false, '', null),
        ('messaging.on_recap_inserted()', false, '', null),
        ('messaging.guard_recap_agreement_insert()', false, '', null),
        ('messaging.on_recap_agreement_inserted()', false, '', null),
        ('messaging.propose_recap(uuid,text,text,text,text)', true, 'influx_admin,influx_agent', 'influx_intro_owner'),
        ('messaging.agree_recap(uuid,integer)', true, 'influx_advertiser,influx_creator', 'influx_intro_owner'),
        ('messaging.read_my_recaps(uuid)', true, 'influx_advertiser,influx_creator', 'influx_intro_owner'),
        ('messaging.read_agent_recaps(uuid,uuid)', true, 'influx_admin,influx_agent', 'influx_intro_owner'),
        ('messaging.recap_prefill(uuid)', true, 'influx_admin,influx_agent', 'influx_intro_owner'))
           f (signature, definer, grantees, owner)
      join pg_catalog.pg_proc p on p.oid = f.signature::regprocedure
  loop
    if v_fn.owner is distinct from v_fn.expected_owner or v_fn.prosecdef <> v_fn.definer
       or v_fn.proconfig is distinct from array['search_path=""']
       or v_fn.prosrc ~* c_dynamic
       or v_fn.prosrc ~* '\mbilling\.'
       or v_fn.prosrc ~* '(insert\s+into|update|delete\s+from)\s+(messaging\.conversations|matching\.)'
       or v_fn.actual is distinct from v_fn.grantees then
      raise exception 'T16 0451: % is not the function of modele §7 (%, %)', v_fn.signature, v_fn.owner,
        v_fn.actual;
    end if;
  end loop;

  -- 12 RG157, RG160: no amount column, no link with billing
  if exists (select 1 from pg_catalog.pg_attribute a
              where a.attrelid in ('messaging.recaps'::regclass, 'messaging.recap_agreements'::regclass)
                and a.attnum > 0 and not a.attisdropped
                and (a.attname ~* 'amount|currency|price|budget|fee|rate|commission'
                     or a.atttypid in ('numeric'::regtype, 'money'::regtype, 'bigint'::regtype)))
     or exists (select 1 from pg_catalog.pg_constraint k
                 where k.conrelid in ('messaging.recaps'::regclass, 'messaging.recap_agreements'::regclass)
                   and k.contype = 'f'
                   and k.confrelid::regclass::text !~ '^(messaging|identity)\.') then
    raise exception 'T16 0451: a recap holds an amount or a link outside messaging and identity';
  end if;

  -- append-only, forced RLS, no right for a human nor an execution role but the owner of the doors
  if (select pg_catalog.count(*) from pg_catalog.pg_trigger t
       where t.tgrelid in ('messaging.recaps'::regclass, 'messaging.recap_agreements'::regclass)
         and t.tgfoid = 'influx.assert_append_only()'::regprocedure) <> 4
     or exists (select 1 from pg_catalog.pg_class c
                 where c.oid in ('messaging.recaps'::regclass, 'messaging.recap_agreements'::regclass)
                   and not (c.relrowsecurity and c.relforcerowsecurity))
     or exists (select 1
                  from pg_catalog.unnest(array['influx_advertiser', 'influx_creator', 'influx_agent',
                                               'influx_admin', 'influx_app', 'influx_worker', 'anon',
                                               'authenticated', 'service_role']) r (role),
                       pg_catalog.unnest(array['messaging.recaps', 'messaging.recap_agreements']) t (name)
                 where pg_catalog.has_any_column_privilege(r.role, t.name, 'SELECT,INSERT,UPDATE,REFERENCES'))
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'messaging.recaps', 'UPDATE')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'messaging.recap_agreements', 'UPDATE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'messaging.recaps', 'DELETE,TRUNCATE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'messaging.recap_agreements',
                                       'DELETE,TRUNCATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.recaps', 'seq', 'INSERT')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.recap_agreements', 'agreed_at',
                                        'INSERT') then
    raise exception 'T16 0451: the recaps are not append-only, walled and written by the doors alone';
  end if;
  if (select pg_catalog.count(*) from pg_catalog.pg_policies p
       where p.schemaname = 'messaging' and p.tablename in ('recaps', 'recap_agreements')
         and p.roles = array['influx_intro_owner']::name[]) <> 6
     or (select pg_catalog.count(*) from pg_catalog.pg_policies p
          where p.schemaname = 'messaging' and p.tablename in ('recaps', 'recap_agreements')
            and p.permissive = 'RESTRICTIVE' and p.qual = 'false') <> 2
     or not exists (select 1 from pg_catalog.pg_policies p
                     where p.schemaname = 'campaigns' and p.tablename = 'campaign_published_snapshots'
                       and p.policyname = 'campaign_published_snapshots_intro_owner_internal_select'
                       and p.cmd = 'SELECT' and p.roles = array['influx_intro_owner']::name[]
                       and p.qual like '%has_aal2()%') then
    raise exception 'T16 0451: the policies of the recaps are not those of modele §7';
  end if;

  -- the catalogue
  if (select pg_catalog.count(*) from audit.event_types e
       where e.code in ('recap.proposed', 'recap.agreed') and e.subject_type = 'recap') <> 2 then
    raise exception 'T16 0451: recap.proposed or recap.agreed is missing';
  end if;

  -- no owner left with CREATE; no BYPASSRLS nor SUPERUSER
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'messaging', 'CREATE') then
    raise exception 'T16 0451: influx_intro_owner kept CREATE on messaging';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_intro_owner' and (r.rolbypassrls or r.rolsuper)) then
    raise exception 'T16 0451: influx_intro_owner bypasses RLS';
  end if;
end
$$;
