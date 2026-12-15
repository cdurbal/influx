-- =============================================================================
-- 0350_profiles_creator_line_audience
-- -----------------------------------------------------------------------------
-- D110 (founder, 2026-12-15; jalons/ruj/tech-audience-carousel.md §1, B2; matching-audience-carousel.md
-- B5, D1 to D6, C1, C2): the audience of EVERY network line in share bands, derived per line, so that
-- the opened profile and the preview (0351) serve it line by line. Amends EC-L2D-9: the storefront keeps
-- the audience of the primary line (search F6, reasons, card), each line now carries its own.
--
-- 1. Four derived columns on profiles.creator_public_networks (already keyed by the line, its RLS, its
--    policies, its cascade and its erasure in place): main_audience_country, main_audience_share_band,
--    audience_gender_band and audience_bands (jsonb array of {dimension, code, shareBand}). Existing
--    rows: null and '[]' until the reprise of §4.
-- 2. Rights: SELECT of the four columns to influx_creator_search_definer (the door of 0351 reads them
--    through profiles.creator_line_audiences). influx_creator, influx_agent and influx_admin read them
--    by their table SELECT of 0218 (own / aal2 policies); influx_identity_definer writes them by its
--    table S, I, U of 0218. influx_advertiser: NOTHING (0218 revoke all, no column grant).
--    influx_privacy_definer: in 0352, with the export.
-- 3. THE derivation of the audience of one line, profiles.refresh_creator_public_line_audience(uuid),
--    SECURITY DEFINER owned by influx_identity_definer, empty search_path, NO EXECUTE for anyone: RG58
--    by the three bound functions of 0218 (a share under 10 absent, B5 D1), no remainder nor any value
--    across lines (D6); it rewrites the storefront with THE SAME values when the line is primary (D5,
--    by construction). profiles.refresh_creator_public_audience(uuid) (same signature, owner, callers)
--    empties the storefront when the account holds no primary line any more, then derives every line;
--    the trigger function profiles.derive_creator_public_audience() derives the line it touches.
-- 4. Reprise (replayed by db-tests/profiles-creator-bands.test.ts): every line derived again, as the
--    owner of the derivations; the storefront of the primary lines rewritten to the same values.
-- 5. THE read of the audiences of the served lines, profiles.creator_line_audiences(uuid): SECURITY
--    INVOKER, STABLE, empty search_path, owned by the migration role as profiles.creator_layer_a(); its
--    lines are those of creator_layer_a() itself (the served predicate and the order written once, B5
--    D3), keyed by lineKey, which never leaves apps/api nor the door. EXECUTE for influx_creator (the
--    preview) and influx_creator_search_definer (the door of 0351) alone.
-- 6. End-state assertions.
--
-- Nothing served changes here: no door, no creator_layer_a(), no search function is recreated (0351
-- serves the column on the opened profile; the card, the selections and the search are untouched, C3,
-- C4).
--
-- EC-D110-01 (micro-gaps, the safest choice):
--   EC-D110-01-1  the update of a line's columns is skipped when nothing changes (AC-8: its updated_at
--                 stays); the storefront of a primary line is rewritten as 0218 did (delete and insert
--                 of creator_public_audience, update of the three columns), its behaviour unchanged.
--   EC-D110-01-2  the main country of a line whose share is under 10 is served in lt_50, as the primary
--                 one is today (RG58 read as written; tech-audience-carousel.md §4 (3), to confirm by
--                 expert-matching).
--   EC-D110-01-3  a line without any value served reads null through creator_line_audiences (AC-5):
--                 « nothing of the audience served » is decided in SQL, never in apps/api.
--
-- ROLLBACK (nothing entered, all derived): a new migration that recreates
-- profiles.refresh_creator_public_audience(uuid) and profiles.derive_creator_public_audience() as in
-- 0218 §5 (as influx_identity_definer), drops profiles.creator_line_audiences(uuid) and
-- profiles.refresh_creator_public_line_audience(uuid), revokes the column grant of §2 and drops the four
-- columns; after 0351 is rolled back (the door of 0327) and apps/api reverted.
-- =============================================================================

-- 1. Four derived columns per line (D110; 07 RG58; B5 D1 to D6) ------------------------------------------

alter table profiles.creator_public_networks
  add column if not exists main_audience_country    char(2),
  add column if not exists main_audience_share_band text,
  add column if not exists audience_gender_band     text,
  add column if not exists audience_bands           jsonb not null default '[]'::jsonb;

alter table profiles.creator_public_networks
  drop constraint if exists creator_public_networks_main_audience_country,
  add constraint creator_public_networks_main_audience_country
    check (main_audience_country ~ '^[A-Z]{2}$'),
  drop constraint if exists creator_public_networks_main_audience_share_band,
  add constraint creator_public_networks_main_audience_share_band
    check (main_audience_share_band in ('ge_80', '50_80', 'lt_50')),
  drop constraint if exists creator_public_networks_audience_gender_band,
  add constraint creator_public_networks_audience_gender_band
    check (audience_gender_band in ('female_majority', 'male_majority', 'mixed')),
  drop constraint if exists creator_public_networks_audience_bands_array,
  add constraint creator_public_networks_audience_bands_array
    check (pg_catalog.jsonb_typeof(audience_bands) = 'array');

comment on column profiles.creator_public_networks.main_audience_country is
  'D110 (0350): the main audience country of THIS line (slot 0), derived by '
  'profiles.refresh_creator_public_line_audience(); null without one.';
comment on column profiles.creator_public_networks.main_audience_share_band is
  'D110 (0350, 07 RG58): band of the share of the main country of this line, ge_80, 50_80, lt_50; '
  'null without a share. Never the share itself.';
comment on column profiles.creator_public_networks.audience_gender_band is
  'D110 (0350, 07 RG58, RG61): gender band of the audience of this line; null when undeclared.';
comment on column profiles.creator_public_networks.audience_bands is
  'D110 (0350, 07 RG58): the other countries and the age bands of this line, '
  '[{dimension, code, shareBand}], a share under 10 absent; never a share, a remainder nor any value '
  'across lines (B5 D1, D6).';

-- 2. Rights (03 P5: no right of influx_advertiser; the door's owner reads the four columns) --------------

grant select (main_audience_country, main_audience_share_band, audience_gender_band, audience_bands)
   on profiles.creator_public_networks to influx_creator_search_definer;

-- 3. The derivations, as their owner (03 P7 rule 5, window of 0218 §8 and 0225 §5) ----------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_identity_definer', current_user);
end
$$;
grant create on schema profiles to influx_identity_definer;
set role influx_identity_definer;

create or replace function profiles.refresh_creator_public_line_audience(p_social_account_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account  uuid;
  v_primary  boolean;
  v_country  char(2);
  v_share    smallint;
  v_female   bigint;
  v_male     bigint;
  v_genders  bigint := 0;
  v_main     text;
  v_gender   text;
  v_bands    jsonb;
begin
  select s.account_id, s.is_primary into v_account, v_primary
    from profiles.creator_social_accounts s
   where s.id = p_social_account_id;
  if v_account is null then
    -- the line is gone: its row went with it (cascade), the storefront follows its primary line
    return;
  end if;

  select c.country_code, c.share_percent into v_country, v_share
    from profiles.creator_audience_countries c
   where c.social_account_id = p_social_account_id and c.slot = 0;

  -- RG58 (B5 D1): the other countries and the age bands in share bands, a share under 10 absent
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                    'dimension', b.dimension, 'code', b.bucket, 'shareBand', b.share_band)
                  order by b.dimension, b.bucket), '[]'::jsonb)
    into v_bands
    from (select 'country'::text as dimension, c.country_code::text as bucket,
                 profiles.audience_share_band(c.share_percent) as share_band
            from profiles.creator_audience_countries c
           where c.social_account_id = p_social_account_id and c.slot > 0
          union all
          select 'age'::text, a.age_band_code::text,
                 profiles.audience_share_band(a.share_percent)
            from profiles.creator_audience_ages a
           where a.social_account_id = p_social_account_id) b
   where b.share_band is not null;

  select pg_catalog.sum(g.share_percent) filter (where g.gender_code = 'female'),
         pg_catalog.sum(g.share_percent) filter (where g.gender_code = 'male'),
         pg_catalog.count(*)
    into v_female, v_male, v_genders
    from profiles.creator_audience_genders g
   where g.social_account_id = p_social_account_id;

  v_main   := profiles.main_audience_share_band(v_share);
  v_gender := case when v_genders > 0 then
                profiles.audience_gender_band(coalesce(v_female, 0)::integer,
                                              coalesce(v_male, 0)::integer)
              end;

  -- AC-8, EC-D110-01-1: this line alone, and only when a value changes (its updated_at kept otherwise)
  update profiles.creator_public_networks n
     set main_audience_country    = v_country,
         main_audience_share_band = v_main,
         audience_gender_band     = v_gender,
         audience_bands           = v_bands
   where n.social_account_id = p_social_account_id
     and (n.main_audience_country, n.main_audience_share_band, n.audience_gender_band,
          n.audience_bands)
         is distinct from (v_country, v_main, v_gender, v_bands);

  -- EC-L2D-9 kept for the fields of the creator (search F6, reasons, card): the primary line, the same
  -- values (B5 D5)
  if v_primary then
    delete from profiles.creator_public_audience a where a.account_id = v_account;
    insert into profiles.creator_public_audience (account_id, dimension, bucket, share_band)
    select v_account, e ->> 'dimension', e ->> 'code', e ->> 'shareBand'
      from pg_catalog.jsonb_array_elements(v_bands) e;
    update profiles.creator_public_profiles p
       set main_audience_country    = v_country,
           main_audience_share_band = v_main,
           audience_gender_band     = v_gender
     where p.account_id = v_account;
  end if;
end
$$;

comment on function profiles.refresh_creator_public_line_audience(uuid) is
  'D110 (0350; 07 RG56 to RG61; B5 D1 to D6): (re)writes the audience of ONE line in share bands on its '
  'row of creator_public_networks (main country and its band, gender band, the other countries and '
  'the age bands, a share under 10 absent), only when a value changes; when the line is primary, the '
  'storefront (creator_public_profiles.main_audience_*, creator_public_audience) with the same values. '
  'No value across lines. A line gone: nothing. SECURITY DEFINER owned by influx_identity_definer, '
  'empty search_path; NO EXECUTE for anyone (called by the derivations and the reprise only).';

create or replace function profiles.refresh_creator_public_audience(p_account_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row  record;
begin
  -- no primary line any more: the storefront holds no audience (EC-L2D-9)
  if not exists (select 1 from profiles.creator_social_accounts s
                  where s.account_id = p_account_id and s.is_primary) then
    delete from profiles.creator_public_audience a where a.account_id = p_account_id;
    update profiles.creator_public_profiles p
       set main_audience_country    = null,
           main_audience_share_band = null,
           audience_gender_band     = null
     where p.account_id = p_account_id;
  end if;
  -- D110: every line of the account, the primary one rewriting the storefront
  for v_row in
    select s.id from profiles.creator_social_accounts s
     where s.account_id = p_account_id
     order by s.id
  loop
    perform profiles.refresh_creator_public_line_audience(v_row.id);
  end loop;
end
$$;

comment on function profiles.refresh_creator_public_audience(uuid) is
  '0218, 0350 (07 RG56 to RG61, EC-L2D-9, D110): the audience of every line of a creator again '
  '(refresh_creator_public_line_audience), the storefront from his PRIMARY line; no primary line: the '
  'storefront emptied (main country, its band, gender band null, creator_public_audience absent). '
  'Called when the primary line changes or goes (derive_creator_public_network). SECURITY DEFINER '
  'owned by influx_identity_definer, empty search_path; NO EXECUTE for anyone.';

create or replace function profiles.derive_creator_public_audience()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform profiles.refresh_creator_public_line_audience(old.social_account_id);
    return null;
  end if;
  perform profiles.refresh_creator_public_line_audience(new.social_account_id);
  -- a row moved to another line: the one it left as well
  if tg_op = 'UPDATE' and new.social_account_id is distinct from old.social_account_id then
    perform profiles.refresh_creator_public_line_audience(old.social_account_id);
  end if;
  return null;
end
$$;

comment on function profiles.derive_creator_public_audience() is
  'AFTER INSERT OR UPDATE OR DELETE on the three exact audience tables (0218, 0350): the audience of '
  'the line touched again (refresh_creator_public_line_audience), and of the line a row left. SECURITY '
  'DEFINER owned by influx_identity_definer, empty search_path, NO grant.';

revoke all on function profiles.refresh_creator_public_line_audience(uuid)
  from public, anon, authenticated, service_role;
revoke all on function profiles.refresh_creator_public_audience(uuid)
  from public, anon, authenticated, service_role;
revoke all on function profiles.derive_creator_public_audience()
  from public, anon, authenticated, service_role;

-- 4. Reprise: every line derived again, as the owner (replayed by db-tests/profiles-creator-bands) ------
-- <reprise>
do $$
declare
  v_row  record;
begin
  for v_row in select s.id from profiles.creator_social_accounts s order by s.id loop
    perform profiles.refresh_creator_public_line_audience(v_row.id);
  end loop;
end
$$;
-- </reprise>

reset role;
revoke create on schema profiles from influx_identity_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 5. THE read of the audiences of the served lines (the migration role, as creator_layer_a) -------------

create or replace function profiles.creator_line_audiences(p_account_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  -- {"<lineKey>": {mainCountry, mainShareBand, genderBand, bands[]} | null}: never served as it is
  select coalesce(pg_catalog.jsonb_object_agg(
           l.line ->> 'lineKey',
           case when c.main_audience_country is null and c.main_audience_share_band is null
                     and c.audience_gender_band is null and c.audience_bands = '[]'::jsonb then null
                else pg_catalog.jsonb_build_object(
                       'mainCountry',   c.main_audience_country::text,
                       'mainShareBand', c.main_audience_share_band,
                       'genderBand',    c.audience_gender_band,
                       'bands',         c.audience_bands)
           end), '{}'::jsonb)
    from pg_catalog.jsonb_array_elements(
           coalesce(profiles.creator_layer_a(p_account_id) -> 'lines', '[]'::jsonb)) l (line)
    join profiles.creator_public_networks c
      on c.social_account_id = (l.line ->> 'lineKey')::uuid
$$;

comment on function profiles.creator_line_audiences(uuid) is
  'D110 (0350; tech-audience-carousel.md §1.2, B3; B5 D3, D4): the audience in share bands of each line '
  'that profiles.creator_layer_a() serves for p_account_id, keyed by its lineKey (never served: the '
  'door and apps/api put each audience into its line and drop the key); null for a line without any '
  'value served (AC-5); {} without a storefront the caller may read. Reads the four derived columns '
  'of creator_public_networks alone, never the exact audience nor the line of identity. SECURITY '
  'INVOKER (the rights of the caller decide what it reads), STABLE, empty search_path, owned by the '
  'migration role; EXECUTE for influx_creator (the preview) and influx_creator_search_definer (the '
  'door of the opened profile, 0351) alone.';

revoke all on function profiles.creator_line_audiences(uuid)
  from public, anon, authenticated, service_role;
grant execute on function profiles.creator_line_audiences(uuid)
   to influx_creator, influx_creator_search_definer;

-- 6. End-state assertions (AC-7; 0345 S-6, S2, RUHS-1 replayed) -----------------------------------------

do $$
declare
  c_read     constant regprocedure := 'profiles.creator_line_audiences(uuid)'::regprocedure;
  c_layer    constant regprocedure := 'profiles.creator_layer_a(uuid)'::regprocedure;
  c_derived  constant regprocedure[] := array[
    'profiles.refresh_creator_public_line_audience(uuid)'::regprocedure,
    'profiles.refresh_creator_public_audience(uuid)'::regprocedure,
    'profiles.derive_creator_public_audience()'::regprocedure];
  v_proc     regprocedure;
  v_bad      text;
begin
  -- the read: its two callers exactly, never a brand, the app, the worker nor the internal roles
  select string_agg(a.grantee::regrole::text, ', ' order by a.grantee::regrole::text) into v_bad
    from pg_catalog.pg_proc p,
         pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
   where p.oid = c_read
     and a.privilege_type = 'EXECUTE'
     and a.grantee <> p.proowner;
  if v_bad is distinct from 'influx_creator, influx_creator_search_definer' then
    raise exception 'profiles.creator_line_audiences() executable by: % (D110, AC-7)', v_bad;
  end if;
  select string_agg(r, ', ') into v_bad
    from unnest(array['influx_advertiser', 'influx_app', 'influx_worker', 'influx_agent',
                      'influx_admin']) r
   where pg_catalog.has_function_privilege(r, c_read, 'EXECUTE');
  if v_bad is not null then
    raise exception 'profiles.creator_line_audiences() reachable by: % (D110, AC-7)', v_bad;
  end if;
  if (select p.prosecdef or p.provolatile::text <> 's'
             or p.proconfig is distinct from array['search_path=""']
        from pg_catalog.pg_proc p where p.oid = c_read) then
    raise exception 'profiles.creator_line_audiences() must be a STABLE SECURITY INVOKER, empty '
                    'search_path (D110)';
  end if;
  -- B5 D1, P5: the read never names the exact audience nor the line of identity
  if (select p.prosrc ~ '(creator_audience_|creator_social_accounts|share_percent)'
        from pg_catalog.pg_proc p where p.oid = c_read) then
    raise exception 'profiles.creator_line_audiences() reads an exact table or a share (D110, B5)';
  end if;

  -- the derivations: SECURITY DEFINER of influx_identity_definer, empty search_path, no EXECUTE
  foreach v_proc in array c_derived loop
    if (select not p.prosecdef
               or pg_catalog.pg_get_userbyid(p.proowner) <> 'influx_identity_definer'
               or p.proconfig is distinct from array['search_path=""']
          from pg_catalog.pg_proc p where p.oid = v_proc) then
      raise exception '% must be SECURITY DEFINER owned by influx_identity_definer, empty search_path '
                      '(D110)', v_proc;
    end if;
    select string_agg(a.grantee::regrole::text, ', ') into v_bad
      from pg_catalog.pg_proc p,
           pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
     where p.oid = v_proc
       and a.privilege_type = 'EXECUTE'
       and a.grantee <> p.proowner;
    if v_bad is not null then
      raise exception '% executable by: % (D110, AC-7)', v_proc, v_bad;
    end if;
  end loop;

  -- AC-7, P5: the advertiser holds no privilege of the table, nor of any of its columns
  if pg_catalog.has_table_privilege('influx_advertiser', 'profiles.creator_public_networks',
                                    'SELECT, INSERT, UPDATE, DELETE')
     or pg_catalog.has_any_column_privilege('influx_advertiser', 'profiles.creator_public_networks',
                                            'SELECT, INSERT, UPDATE') then
    raise exception 'influx_advertiser holds a privilege on profiles.creator_public_networks (D110, P5)';
  end if;

  -- creator_layer_a() unchanged (0345 S-6, S2, RUHS-1 replayed)
  select string_agg(a.grantee::regrole::text, ', ' order by a.grantee::regrole::text) into v_bad
    from pg_catalog.pg_proc p,
         pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
   where p.oid = c_layer
     and a.privilege_type = 'EXECUTE'
     and a.grantee <> p.proowner;
  if v_bad is distinct from
       'influx_admin, influx_agent, influx_creator, influx_creator_search_definer' then
    raise exception 'profiles.creator_layer_a() executable by: % (S-6)', v_bad;
  end if;
  if (select p.prosecdef or p.provolatile::text <> 's'
             or p.proconfig is distinct from array['search_path=""']
             or p.prosrc like '%HH24%'
             or p.prosrc not like '%timezone(''UTC'', p.published_at), ''YYYY-MM'')%'
             or p.prosrc not like '%timezone(''UTC'', c.figures_measured_at),%''YYYY-MM-DD'')%'
             or p.prosrc not like '%timezone(''UTC'', b.granted_at),%''YYYY-MM-DD'')%'
             or p.prosrc like '%main_audience_share_band'', c.%'
        from pg_catalog.pg_proc p where p.oid = c_layer) then
    raise exception 'profiles.creator_layer_a() must stay as 0345 left it (S-6, S2, RUHS-1, D110 C3)';
  end if;
end
$$;
