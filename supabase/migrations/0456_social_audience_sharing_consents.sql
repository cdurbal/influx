-- =============================================================================
-- 0456_social_audience_sharing_consents
-- -----------------------------------------------------------------------------
-- SAD line 02 (jalons/sad/modele.md §1, §2, §7; docs/social-apis/04 RG-CONF04 to RG-CONF08,
-- RG-CONF20; 02 §3.2; D114, D116). Signalled I-4 (security-reviewed: marker at the grouped review).
--
-- The demographic display consent of a network line, per dimension, opt-in by default:
--   1. social.audience_sharing_consents: the current state, PK (social_account_id, dimension), FK
--      (social_account_id, account_id) to profiles.creator_social_accounts ON DELETE CASCADE; an
--      absent row reads false; nothing is created at a connection (RG-CONF05).
--   2. social.audience_sharing_consent_events: the probatory log (RG-CONF20), append-only by
--      influx.assert_append_only() (UPDATE, DELETE, TRUNCATE refused, the 0005 pattern of
--      identity.consent_events); no FK to the line, it outlives it.
--   3. audit.event_types: social.audience_consent_changed (subject creator_social_account), its
--      payload never carries a demographic value.
--   4. Doors (influx_social_definer, EXECUTE influx_creator only):
--      social.set_own_audience_sharing_consents(uuid, boolean x4, text, uuid) and
--      social.read_own_audience_sharing_consents(uuid). In ONE transaction (RG-CONF08): one event per
--      change, the current row, the audit line; each row written refreshes the line through the
--      trigger audience_sharing_consents_derive_line (profiles.derive_line_audience_after_consent(),
--      owned by influx_identity_definer, no grant) calling profiles.refresh_creator_public_line_audience
--      (0350; filtered by the consents from 0457, SAD line 03).
--   5. The reprise D116 (modele §2): every dimension entered by hand in creator_audience_* before
--      SA-2, published or not, becomes shared (includes_official_api = false) with one
--      migration_d116 event; audience_other is not taken over. Replayable (a dimension holding a row
--      is never touched again), followed by end-state assertions.
--
-- I-4 rights summary:
--   - influx_advertiser: NOTHING (no USAGE on social, no table, no door; 02 §4, invariant 6);
--   - influx_creator: SELECT of its own rows on both tables (RLS), EXECUTE on the two doors;
--   - influx_agent, influx_admin: SELECT in aal2, never their own account (15 RG36 pattern of 0414);
--   - influx_social_definer: SELECT, INSERT, UPDATE on the consents; SELECT, INSERT on the log; its
--     0413/0415 reads of the line, the account and the snapshots;
--   - influx_identity_definer: owns profiles.derive_line_audience_after_consent() (no EXECUTE for
--     anyone); profiles.refresh_creator_public_line_audience keeps no executor (t1 AC-7).
--   Every door: SECURITY DEFINER, search_path = '', no dynamic SQL, REVOKE then targeted GRANT.
--
-- Micro-gaps (EC):
--   EC-SAD-02-1  dimension codes audience_country|audience_age|audience_gender|audience_other
--                (02 §3.2, 04 RG-CONF04); the snapshots of 0414 keep country|age|gender|other.
--   EC-SAD-02-2  a "live" connection for includes_official_api = every status but disconnected,
--                revoked and suspended_by_admin (the statuses the 0457 trigger turns to false,
--                modele §2).
--   EC-SAD-02-3  the log id is a bigint identity (last_event_id references it); request_id is a uuid
--                (apps/api request ids, server.ts requestIdOf).
--   EC-SAD-02-4  the four booleans all null is refused 22023 (nothing to change); setting false a
--                dimension without row writes nothing (an absent row already reads false).
--   EC-SAD-02-5  the refresh of modele §1 runs through a row trigger on the consents (owned by
--                influx_identity_definer, no grant) instead of an EXECUTE grant to the door's owner:
--                the derivation keeps no executor (t1 AC-7, 0350); same transaction, before the audit
--                line instead of after it, the same end state.
--
-- ROLLBACK (before any creator_ui event):
--   drop function social.set_own_audience_sharing_consents(uuid, boolean, boolean, boolean, boolean,
--   text, uuid), social.read_own_audience_sharing_consents(uuid); drop trigger
--   audience_sharing_consents_derive_line and function profiles.derive_line_audience_after_consent();
--   delete from audit.event_types where code =
--   'social.audience_consent_changed' (no audit line yet); drop table
--   social.audience_sharing_consents, social.audience_sharing_consent_events.
-- =============================================================================

-- 1. social.audience_sharing_consent_events (RG-CONF20, append-only) ----------------------------------

create table if not exists social.audience_sharing_consent_events (
  id                     bigint      not null generated always as identity primary key,
  account_id             uuid        not null references identity.accounts (id),
  -- no foreign key: the log outlives a deleted line (the 0217 metrics_history pattern)
  social_account_id      uuid        not null,
  network_code           text        not null references reference.networks (code),
  dimension              text        not null,
  is_shared_with_brands  boolean     not null,
  includes_official_api  boolean     not null,
  source                 text        not null,
  label_version          text,
  request_id             uuid,
  occurred_at            timestamptz not null default now(),

  constraint audience_sharing_consent_events_dimension_closed
    check (dimension in ('audience_country', 'audience_age', 'audience_gender', 'audience_other')),
  constraint audience_sharing_consent_events_includes_shared
    check (is_shared_with_brands or not includes_official_api),
  constraint audience_sharing_consent_events_source_closed
    check (source in ('creator_ui', 'migration_d116', 'oauth_disconnect', 'erasure')),
  constraint audience_sharing_consent_events_label_required
    check (source <> 'creator_ui' or label_version is not null),
  constraint audience_sharing_consent_events_label_shape
    check (label_version is null or label_version ~ '^[a-z0-9][a-z0-9._-]{0,39}$')
);

create index if not exists audience_sharing_consent_events_account_idx
  on social.audience_sharing_consent_events (account_id, occurred_at desc);
create index if not exists audience_sharing_consent_events_line_idx
  on social.audience_sharing_consent_events (social_account_id, dimension, occurred_at desc);

comment on table social.audience_sharing_consent_events is
  'SAD (0456; 04 RG-CONF08, RG-CONF20): probatory log of the demographic display consents of a network '
  'line, one row per change, both ways. APPEND-ONLY (UPDATE, DELETE, TRUNCATE refused for every role, '
  'owner included). Never a demographic value. Written by the doors of influx_social_definer and the '
  'reprise D116 only. ZERO right for influx_advertiser.';
comment on column social.audience_sharing_consent_events.source is
  'creator_ui (the PATCH of the creator, label_version required), migration_d116 (reprise of 0456), '
  'oauth_disconnect (0457 trigger) or erasure (privacy.execute_request, 0458).';
comment on column social.audience_sharing_consent_events.label_version is
  'Version of the label displayed beside the switch (RG-CONF08); required for creator_ui.';
comment on column social.audience_sharing_consent_events.request_id is
  'Correlation with the request of apps/api; never exported (modele §6).';
comment on index social.audience_sharing_consent_events_account_idx is
  'History of an account: export (0458) and the creator''s own reading.';
comment on index social.audience_sharing_consent_events_line_idx is
  'History of one line and dimension: "what was shared on 14 March?".';

drop trigger if exists audience_sharing_consent_events_append_only
  on social.audience_sharing_consent_events;
create trigger audience_sharing_consent_events_append_only
  before update or delete on social.audience_sharing_consent_events
  for each row execute function influx.assert_append_only();

drop trigger if exists audience_sharing_consent_events_no_truncate
  on social.audience_sharing_consent_events;
create trigger audience_sharing_consent_events_no_truncate
  before truncate on social.audience_sharing_consent_events
  for each statement execute function influx.assert_append_only();

-- 2. social.audience_sharing_consents (RG-CONF04, RG-CONF05) -----------------------------------------

create table if not exists social.audience_sharing_consents (
  social_account_id      uuid        not null,
  account_id             uuid        not null,
  dimension              text        not null,
  is_shared_with_brands  boolean     not null default false,
  includes_official_api  boolean     not null default false,
  label_version          text,
  last_event_id          bigint      not null
    references social.audience_sharing_consent_events (id),
  updated_at             timestamptz not null default now(),

  primary key (social_account_id, dimension),
  constraint audience_sharing_consents_line_fk
    foreign key (social_account_id, account_id)
    references profiles.creator_social_accounts (id, account_id) on delete cascade,
  constraint audience_sharing_consents_dimension_closed
    check (dimension in ('audience_country', 'audience_age', 'audience_gender', 'audience_other')),
  constraint audience_sharing_consents_includes_shared
    check (is_shared_with_brands or not includes_official_api),
  constraint audience_sharing_consents_label_shape
    check (label_version is null or label_version ~ '^[a-z0-9][a-z0-9._-]{0,39}$')
);

create index if not exists audience_sharing_consents_account_idx
  on social.audience_sharing_consents (account_id);

comment on table social.audience_sharing_consents is
  'SAD (0456; 02 §3.2, 04 RG-CONF04 to RG-CONF08, D116): current demographic display consent of a '
  'network line, per dimension. An absent row reads false (opt-in, RG-CONF05): nothing is created at a '
  'connection, the manual editor writes none. Independent of OAuth and of the marketing consent '
  '(RG-CONF07). Written by social.set_own_audience_sharing_consents only. ZERO right for '
  'influx_advertiser.';
comment on column social.audience_sharing_consents.is_shared_with_brands is
  'The creator shows this dimension of the audience of the line to brands (Layer A bands, Layer I '
  'after reveal).';
comment on column social.audience_sharing_consents.includes_official_api is
  'The shared dimension may be served from the official API snapshot (modele §3); false when not '
  'shared, or when the switch was set without a live connection.';
comment on column social.audience_sharing_consents.last_event_id is
  'The log row that produced this state.';
comment on index social.audience_sharing_consents_account_idx is
  'RLS account predicate and the creator''s listing.';

drop trigger if exists audience_sharing_consents_touch_updated_at on social.audience_sharing_consents;
create trigger audience_sharing_consents_touch_updated_at
  before update on social.audience_sharing_consents
  for each row execute function influx.touch_updated_at();

-- 3. Row level security and privileges (02 §4: nothing for influx_advertiser) ---------------------------

alter table social.audience_sharing_consents       enable row level security;
alter table social.audience_sharing_consents       force  row level security;
alter table social.audience_sharing_consent_events enable row level security;
alter table social.audience_sharing_consent_events force  row level security;

revoke all on social.audience_sharing_consents, social.audience_sharing_consent_events
  from public, anon, authenticated, service_role, influx_advertiser;
revoke all on sequence social.audience_sharing_consent_events_id_seq
  from public, anon, authenticated, service_role, influx_advertiser;

grant select on social.audience_sharing_consents, social.audience_sharing_consent_events
  to influx_creator, influx_agent, influx_admin;

drop policy if exists audience_sharing_consents_creator_select_own on social.audience_sharing_consents;
create policy audience_sharing_consents_creator_select_own on social.audience_sharing_consents
  for select to influx_creator
  using (account_id = (select influx.current_account_id()));

drop policy if exists audience_sharing_consents_internal_select on social.audience_sharing_consents;
create policy audience_sharing_consents_internal_select on social.audience_sharing_consents
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and account_id is distinct from (select influx.current_account_id()));

drop policy if exists audience_sharing_consent_events_creator_select_own
  on social.audience_sharing_consent_events;
create policy audience_sharing_consent_events_creator_select_own
  on social.audience_sharing_consent_events
  for select to influx_creator
  using (account_id = (select influx.current_account_id()));

drop policy if exists audience_sharing_consent_events_internal_select
  on social.audience_sharing_consent_events;
create policy audience_sharing_consent_events_internal_select
  on social.audience_sharing_consent_events
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and account_id is distinct from (select influx.current_account_id()));

-- the owner of the doors
grant select, insert, update on social.audience_sharing_consents to influx_social_definer;
drop policy if exists audience_sharing_consents_social_definer_select on social.audience_sharing_consents;
create policy audience_sharing_consents_social_definer_select on social.audience_sharing_consents
  for select to influx_social_definer
  using (true);
drop policy if exists audience_sharing_consents_social_definer_insert on social.audience_sharing_consents;
create policy audience_sharing_consents_social_definer_insert on social.audience_sharing_consents
  for insert to influx_social_definer
  with check (true);
drop policy if exists audience_sharing_consents_social_definer_update on social.audience_sharing_consents;
create policy audience_sharing_consents_social_definer_update on social.audience_sharing_consents
  for update to influx_social_definer
  using (true)
  with check (true);

grant select, insert on social.audience_sharing_consent_events to influx_social_definer;
drop policy if exists audience_sharing_consent_events_social_definer_select
  on social.audience_sharing_consent_events;
create policy audience_sharing_consent_events_social_definer_select
  on social.audience_sharing_consent_events
  for select to influx_social_definer
  using (true);
drop policy if exists audience_sharing_consent_events_social_definer_insert
  on social.audience_sharing_consent_events;
create policy audience_sharing_consent_events_social_definer_insert
  on social.audience_sharing_consent_events
  for insert to influx_social_definer
  with check (true);

-- 4. The audit code (RG-CONF20: never a demographic value in its payload) --------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('social.audience_consent_changed', 'social', 'creator_social_account', 'info', 'exported')
on conflict (code) do nothing;

-- 5. The refresh of the line on every change of its consents (EC-SAD-02-5) -------------------------------
-- A trigger function owned by influx_identity_definer, the owner of the derivation, with NO grant (the
-- 0350 pattern of derive_creator_public_audience): profiles.refresh_creator_public_line_audience keeps
-- no executor (t1 AC-7). Created by the owner of the table, then REVOKE and the owner change (0423 §4.2).

create or replace function profiles.derive_line_audience_after_consent()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and new.is_shared_with_brands is not distinct from old.is_shared_with_brands
     and new.includes_official_api is not distinct from old.includes_official_api then
    return null;
  end if;
  perform profiles.refresh_creator_public_line_audience(new.social_account_id);
  return null;
end
$$;

comment on function profiles.derive_line_audience_after_consent() is
  'SAD (0456; modele §1, 04 RG-CONF08): AFTER INSERT OR UPDATE on social.audience_sharing_consents, a '
  'shared or included flag written: profiles.refresh_creator_public_line_audience of the line, in the '
  'transaction of the change (the door, the reprise D116, the 0457 disconnection, the 0458 erasure). '
  'SECURITY DEFINER owned by influx_identity_definer, empty search_path; no EXECUTE for anyone.';

drop trigger if exists audience_sharing_consents_derive_line on social.audience_sharing_consents;
create trigger audience_sharing_consents_derive_line
  after insert or update on social.audience_sharing_consents
  for each row execute function profiles.derive_line_audience_after_consent();

revoke all on function profiles.derive_line_audience_after_consent()
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_identity_definer', current_user);
end
$$;
grant create on schema profiles to influx_identity_definer;
alter function profiles.derive_line_audience_after_consent() owner to influx_identity_definer;
revoke create on schema profiles from influx_identity_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 6. The two doors, as influx_social_definer (0415 / 0423 window) -----------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;
set role influx_social_definer;

-- 6.1 the reading: state, availability, date; never a value
create or replace function social.read_own_audience_sharing_consents(p_social_account_id uuid)
returns table (
  dimension              text,
  is_shared_with_brands  boolean,
  includes_official_api  boolean,
  api_availability       text,
  updated_at             timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session  text := session_user;
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
begin
  if (v_session <> 'influx_app' and v_session like 'influx\_%')
     or v_account is null
     or v_role is distinct from 'creator'::identity.account_role
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r on r.account_id = a.id and r.role = 'creator'
           where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_social_account_id is null then
    raise exception 'a network line is required' using errcode = 'invalid_parameter_value';
  end if;

  if not exists (
       select 1
         from profiles.creator_social_accounts s
        where s.id = p_social_account_id and s.account_id = v_account) then
    raise exception 'network line not found' using errcode = 'no_data_found';
  end if;

  return query
    select d.code,
           coalesce(c.is_shared_with_brands, false),
           coalesce(c.includes_official_api, false),
           (select a.availability
              from social.audience_demographics_snapshots a
             where a.social_account_id = p_social_account_id
               and a.account_id = v_account
               and a.dimension = d.snapshot_dimension
             order by a.collected_at desc, a.id desc
             limit 1),
           c.updated_at
      from (values ('audience_country', 'country', 1),
                   ('audience_age',     'age',     2),
                   ('audience_gender',  'gender',  3),
                   ('audience_other',   'other',   4)) d (code, snapshot_dimension, ord)
      left join social.audience_sharing_consents c
        on c.social_account_id = p_social_account_id
       and c.account_id = v_account
       and c.dimension = d.code
     order by d.ord;
end
$$;

comment on function social.read_own_audience_sharing_consents(uuid) is
  'SAD (0456; modele §1, 04 RG-CONF24): the four demographic display consents of the session creator''s '
  'line, in the order country, age, gender, other: shared, includes_official_api (false without row), '
  'the availability of the latest API snapshot of the dimension (null without one) and the date of the '
  'state (null without row). Never a demographic value. P0002 for an unknown line or another creator''s. '
  'SECURITY DEFINER owned by influx_social_definer, empty search_path; EXECUTE for influx_creator only.';

-- 6.2 the change: one event per change, the audit line, the refresh, in the caller's transaction
create or replace function social.set_own_audience_sharing_consents(
  p_social_account_id  uuid,
  p_audience_country   boolean,
  p_audience_age       boolean,
  p_audience_gender    boolean,
  p_audience_other     boolean,
  p_label_version      text,
  p_request_id         uuid
)
returns table (
  dimension              text,
  is_shared_with_brands  boolean,
  includes_official_api  boolean,
  api_availability       text,
  updated_at             timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_session   text := session_user;
  v_account   uuid := influx.current_account_id();
  v_role      identity.account_role := influx.current_account_role();
  v_now       timestamptz := pg_catalog.now();
  v_network   text;
  v_live      boolean;
  v_wanted    record;
  v_current   record;
  v_exists    boolean;
  v_includes  boolean;
  v_event_id  bigint;
  v_changed   text[] := '{}'::text[];
begin
  if (v_session <> 'influx_app' and v_session like 'influx\_%')
     or v_account is null
     or v_role is distinct from 'creator'::identity.account_role
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r on r.account_id = a.id and r.role = 'creator'
           where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_social_account_id is null
     or (p_audience_country is null and p_audience_age is null
         and p_audience_gender is null and p_audience_other is null)
     or p_label_version is null
     or p_label_version !~ '^[a-z0-9][a-z0-9._-]{0,39}$' then
    raise exception 'invalid sharing consent parameters' using errcode = 'invalid_parameter_value';
  end if;

  -- the line of the session creator, locked against a concurrent change of its consents
  select s.network_code
    into v_network
    from profiles.creator_social_accounts s
   where s.id = p_social_account_id and s.account_id = v_account
     for no key update;
  if not found then
    raise exception 'network line not found' using errcode = 'no_data_found';
  end if;

  -- EC-SAD-02-2: the API may be included only while a connection of the line is live
  v_live := exists (
    select 1
      from social.connections c
     where c.social_account_id = p_social_account_id
       and c.account_id = v_account
       and c.status not in ('disconnected', 'revoked', 'suspended_by_admin'));

  for v_wanted in
    select w.code, w.shared
      from (values ('audience_country', p_audience_country, 1),
                   ('audience_age',     p_audience_age,     2),
                   ('audience_gender',  p_audience_gender,  3),
                   ('audience_other',   p_audience_other,   4)) w (code, shared, ord)
     where w.shared is not null
     order by w.ord
  loop
    select c.is_shared_with_brands, c.includes_official_api
      into v_current
      from social.audience_sharing_consents c
     where c.social_account_id = p_social_account_id and c.dimension = v_wanted.code
       for update;
    v_exists := found;
    v_includes := v_wanted.shared and v_live;

    if (v_exists
        and v_current.is_shared_with_brands = v_wanted.shared
        and v_current.includes_official_api = v_includes)
       or (not v_exists and not v_wanted.shared) then
      continue;
    end if;

    insert into social.audience_sharing_consent_events (
      account_id, social_account_id, network_code, dimension, is_shared_with_brands,
      includes_official_api, source, label_version, request_id, occurred_at
    ) values (
      v_account, p_social_account_id, v_network, v_wanted.code, v_wanted.shared,
      v_includes, 'creator_ui', p_label_version, p_request_id, v_now
    )
    returning id into v_event_id;

    insert into social.audience_sharing_consents as c (
      social_account_id, account_id, dimension, is_shared_with_brands, includes_official_api,
      label_version, last_event_id, updated_at
    ) values (
      p_social_account_id, v_account, v_wanted.code, v_wanted.shared, v_includes,
      p_label_version, v_event_id, v_now
    )
    on conflict on constraint audience_sharing_consents_pkey do update
      set is_shared_with_brands = excluded.is_shared_with_brands,
          includes_official_api = excluded.includes_official_api,
          label_version         = excluded.label_version,
          last_event_id         = excluded.last_event_id,
          updated_at            = excluded.updated_at;

    v_changed := v_changed || v_wanted.code;
  end loop;

  if pg_catalog.cardinality(v_changed) > 0 then
    perform audit.append(
      'social.audience_consent_changed',
      'creator_social_account',
      p_social_account_id,
      pg_catalog.jsonb_build_object(
        'networkCode', v_network,
        'dimensions', pg_catalog.to_jsonb(v_changed),
        'labelVersion', p_label_version
      )
    );
    -- the line is refreshed by audience_sharing_consents_derive_line at each row written above
  end if;

  return query
    select r.dimension, r.is_shared_with_brands, r.includes_official_api, r.api_availability,
           r.updated_at
      from social.read_own_audience_sharing_consents(p_social_account_id) r;
end
$$;

comment on function social.set_own_audience_sharing_consents(uuid, boolean, boolean, boolean, boolean, text, uuid) is
  'SAD (0456; modele §1, 04 RG-CONF04 to RG-CONF08, RG-CONF20): the session creator sets the demographic '
  'display consents of one of his lines, a null boolean leaving its dimension unchanged. '
  'includes_official_api = the value while a connection of the line is live (EC-SAD-02-2), false '
  'otherwise. In the caller''s transaction: one social.audience_sharing_consent_events row (creator_ui, '
  'label_version, request_id) per change, the current row, one audit social.audience_consent_changed '
  '(subject creator_social_account; network code, dimension codes and label version, never a value); '
  'each row written refreshes the line (trigger audience_sharing_consents_derive_line, '
  'profiles.refresh_creator_public_line_audience). Returns the state as '
  'social.read_own_audience_sharing_consents. 22023 for four nulls or a label out of shape; P0002 for '
  'an unknown line or another creator''s. SECURITY DEFINER owned by influx_social_definer, empty '
  'search_path; EXECUTE for influx_creator only.';

revoke all on function social.read_own_audience_sharing_consents(uuid)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
revoke all on function social.set_own_audience_sharing_consents(uuid, boolean, boolean, boolean, boolean, text, uuid)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
grant execute on function social.read_own_audience_sharing_consents(uuid) to influx_creator;
grant execute on function social.set_own_audience_sharing_consents(uuid, boolean, boolean, boolean, boolean, text, uuid)
  to influx_creator;

reset role;
revoke create on schema social from influx_social_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 7. Reprise D116 (modele §2), as the migration role; replayed by db-tests/social-schema (SAD-T1) -------
-- <reprise>
do $$
declare
  v_row    record;
  v_event  bigint;
begin
  for v_row in
    select s.id as social_account_id, s.account_id, s.network_code, d.dimension
      from profiles.creator_social_accounts s
      cross join lateral (
        select 'audience_country'::text as dimension
         where exists (select 1 from profiles.creator_audience_countries x
                        where x.social_account_id = s.id)
        union all
        select 'audience_age'
         where exists (select 1 from profiles.creator_audience_ages x
                        where x.social_account_id = s.id)
        union all
        select 'audience_gender'
         where exists (select 1 from profiles.creator_audience_genders x
                        where x.social_account_id = s.id)
      ) d
     where not exists (select 1 from social.audience_sharing_consents c
                        where c.social_account_id = s.id and c.dimension = d.dimension)
     order by s.id, d.dimension
  loop
    insert into social.audience_sharing_consent_events (
      account_id, social_account_id, network_code, dimension, is_shared_with_brands,
      includes_official_api, source
    ) values (
      v_row.account_id, v_row.social_account_id, v_row.network_code, v_row.dimension, true,
      false, 'migration_d116'
    )
    returning id into v_event;

    insert into social.audience_sharing_consents (
      social_account_id, account_id, dimension, is_shared_with_brands, includes_official_api,
      last_event_id
    ) values (
      v_row.social_account_id, v_row.account_id, v_row.dimension, true, false, v_event
    );
  end loop;
end
$$;
-- </reprise>

-- 8. End-state assertions -------------------------------------------------------------------------------

do $$
begin
  -- every dimension entered by hand holds a row (shared, or withdrawn since by its creator)
  if exists (
       select 1
         from profiles.creator_social_accounts s
        where (exists (select 1 from profiles.creator_audience_countries x where x.social_account_id = s.id)
               and not exists (select 1 from social.audience_sharing_consents c
                                where c.social_account_id = s.id and c.dimension = 'audience_country'))
           or (exists (select 1 from profiles.creator_audience_ages x where x.social_account_id = s.id)
               and not exists (select 1 from social.audience_sharing_consents c
                                where c.social_account_id = s.id and c.dimension = 'audience_age'))
           or (exists (select 1 from profiles.creator_audience_genders x where x.social_account_id = s.id)
               and not exists (select 1 from social.audience_sharing_consents c
                                where c.social_account_id = s.id and c.dimension = 'audience_gender'))) then
    raise exception '0456: a manual audience dimension has no sharing consent (D116)';
  end if;
  -- audience_other is never taken over, the API is never included by the reprise
  if exists (select 1 from social.audience_sharing_consent_events e
              where e.source = 'migration_d116'
                and (e.dimension = 'audience_other' or e.includes_official_api
                     or not e.is_shared_with_brands)) then
    raise exception '0456: the reprise D116 wrote audience_other, the API or a refusal';
  end if;
  -- every current row is the state of its last event, on the same line and dimension
  if exists (select 1
               from social.audience_sharing_consents c
               left join social.audience_sharing_consent_events e on e.id = c.last_event_id
              where e.id is null
                 or e.social_account_id <> c.social_account_id
                 or e.account_id <> c.account_id
                 or e.dimension <> c.dimension
                 or e.is_shared_with_brands <> c.is_shared_with_brands
                 or e.includes_official_api <> c.includes_official_api) then
    raise exception '0456: a sharing consent differs from its last event';
  end if;
  if not exists (select 1 from audit.event_types t
                  where t.code = 'social.audience_consent_changed'
                    and t.subject_type = 'creator_social_account'
                    and t.export_class = 'exported') then
    raise exception '0456: audit code social.audience_consent_changed missing or misclassified';
  end if;
  -- invariant 6: nothing for influx_advertiser
  if has_schema_privilege('influx_advertiser', 'social', 'USAGE')
     or has_any_column_privilege('influx_advertiser', 'social.audience_sharing_consents', 'SELECT')
     or has_any_column_privilege('influx_advertiser', 'social.audience_sharing_consent_events', 'SELECT')
     or has_function_privilege('influx_advertiser',
          'social.read_own_audience_sharing_consents(uuid)', 'EXECUTE')
     or has_function_privilege('influx_advertiser',
          'social.set_own_audience_sharing_consents(uuid, boolean, boolean, boolean, boolean, text, uuid)',
          'EXECUTE') then
    raise exception '0456: influx_advertiser holds a right on the sharing consents';
  end if;
end
$$;
