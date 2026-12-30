-- =============================================================================
-- 0457_social_consented_public_audience
-- -----------------------------------------------------------------------------
-- SAD line 03 (jalons/sad/modele.md §2, §3, §5, §7; docs/social-apis/04 RG-CONF02, RG-CONF09 to
-- RG-CONF11; 07 RG56 to RG61; D110, D116, D123). Signalled I-4 (security-reviewed: marker at the
-- grouped review).
--
-- The public audience of a network line now follows its demographic display consents (0456):
--   0. influx_audience_definer (modele §3, EC-SAD-01-2): a new owner, NOLOGIN NOINHERIT, never
--      BYPASSRLS, without member (pattern of 0438 §4). It reads, by a policy each, the useful columns
--      of the consents, the demographic snapshots, the connections (id, status), creator_audience_*,
--      reference.countries and reference.age_bands, and the official audience badges; it executes NO
--      SECURITY DEFINER function of another owner. The owners of social.* (influx_social_definer,
--      which executes verification.apply_official_* of 0423) and of the queue 4 decisions
--      (influx_verification_definer, which reads verification.evidence_files) stay out of the reach
--      of influx_advertiser (T9.6-O).
--   1. social.shareable_line_audience(uuid): THE rule of modele §3, one source per dimension
--      (country, age, gender): the API when the dimension is shared, includes_official_api = true,
--      its latest snapshot available and the connection live; otherwise the shared declared data
--      (D116); otherwise nothing (CL-C1, RG-CONF11: no row, never 0). SECURITY DEFINER owned by
--      influx_audience_definer, EXECUTE for influx_identity_definer and influx_intro_owner (the
--      reading of line 04), each with USAGE on social and no table right there.
--   2. profiles.refresh_creator_public_line_audience(uuid) recreated (same signature, same owner, still
--      no executor): it reads the rule above; RG58 bands unchanged (a share under 10 absent), only
--      18+ age bands, a dimension not shared empties creator_public_networks and, on the primary
--      line, creator_public_audience and creator_public_profiles.main_audience_*.
--   3. verification.official_line_figures(uuid): the figures of the official "Audience verified"
--      badge of a line (active: official_api; to_refresh: official_api_stale), SECURITY DEFINER owned
--      by influx_audience_definer through the policy badges_audience_definer_select_official (policy
--      _0225 of influx_identity_definer unchanged: it reads no official badge), EXECUTE for
--      influx_identity_definer only.
--   4. profiles.refresh_creator_public_network(uuid) recreated: official > agent_observed > declared
--      (RG-CONF02); the date of the reading; reach declared (RG39); no engagement band but observed by
--      an agent (RG48). creator_public_networks_figures_source admits official_api and
--      official_api_stale.
--   5. Triggers: a dead connection (disconnected, revoked, suspended_by_admin) turns includes to false
--      (oauth_disconnect events, modele §2); statement triggers INSERT and DELETE on
--      social.audience_demographics_snapshots (sync 0417, purges 0415, erasure, cascade) refresh the
--      lines touched; an official audience badge written refreshes the figures of its line.
--   6. Reprise: every line derived again (figures and audience), as the owner.
-- creator_layer_a(), the search doors (0351, 0425) and search.creator_order are untouched: they read
-- the projected columns, now filtered at the source.
--
-- I-4 rights summary:
--   - influx_advertiser: NOTHING new (no USAGE on social, nothing on creator_audience_*);
--   - influx_audience_definer (new): USAGE on social, profiles, reference and verification; SELECT,
--     by a policy each, on the columns the rule and the figures read (audience_sharing_consents,
--     audience_demographics_snapshots, connections (id, status), creator_audience_countries, _ages,
--     _genders, reference.countries (code), reference.age_bands (code, min_age), the official audience
--     badges); owns social.shareable_line_audience and verification.official_line_figures; executes
--     no SECURITY DEFINER function of another owner (asserted);
--   - influx_social_definer: owns social.end_official_sharing_on_disconnect() (no EXECUTE); nothing
--     else new;
--   - influx_identity_definer: USAGE on social, EXECUTE on social.shareable_line_audience and
--     verification.official_line_figures; owns the two profiles trigger functions (no EXECUTE for
--     anyone);
--   - influx_intro_owner: EXECUTE on social.shareable_line_audience (its USAGE on social: line 04).
--   Every function: SECURITY DEFINER, search_path = '', no dynamic SQL, REVOKE then targeted GRANT.
--   Asserted: no role reached from influx_advertiser executes a function of influx_social_definer nor
--   of influx_verification_definer (modele §7, T9.6-O).
--
-- Micro-gaps (EC):
--   EC-SAD-03-1  shareable_line_audience also returns slot (the declared slot 0 stays the main country,
--                D110; the API main = the largest share, ties by code, 4 others at most) and
--                share_percent = floor(share_bp / 100): the derivations of profiles hold no arithmetic
--                (T16.1), the floor is taken here once.
--   EC-SAD-03-2  the API serves a dimension only when its latest snapshot yields at least one valid row
--                (a code of reference.countries, an 18+ band of reference.age_bands, female or male,
--                0 <= shareBp <= 10000); otherwise the shared declared data, then nothing.
--   EC-SAD-03-3  declared genders keep the gender other in the rows (D110 unchanged: a declaration
--                holding only other still gives a band); API genders are female and male only.
--   EC-SAD-03-4  official date = observed_period_end at 00:00 UTC (the UTC day of the reading, 0423),
--                granted_at when absent; creator_public_networks_observed_dated now requires a date
--                for every source but declared (same name).
--   EC-SAD-03-5  one connection per line (UNIQUE social_account_id): the disconnection trigger turns
--                includes to false on every dimension of the line holding it, one event each, and
--                appends one audit social.audience_consent_changed (source oauth_disconnect).
--   EC-SAD-03-6  the reprise runs as influx_identity_definer, the owner (the migration role holds no
--                EXECUTE on the derivations).
--   EC-SAD-03-7  a declared row carries share_bp = null and its typed share in share_percent: no basis
--                point is computed from a percent (T16.1, no arithmetic on a share in percent); the exact
--                share of Couche I (line 04) is share_bp for the API, share_percent for the declared.
--
-- ROLLBACK (no data lost: the projection is derived): drop triggers
--   connections_end_official_sharing, audience_demographics_snapshots_derive_line_insert,
--   audience_demographics_snapshots_derive_line_delete, badges_derive_official_network and their
--   functions; replay the function bodies of 0350 and 0225 (then their reprises); drop function
--   social.shareable_line_audience(uuid), verification.official_line_figures(uuid); restore the two
--   CHECK of 0218/0225 after setting official_api% rows to declared; revoke the grants and drop the
--   policies of section 3; drop role influx_audience_definer.
-- =============================================================================

-- 1. The provenance of the figures (modele §5, RG-CONF02) --------------------------------------------

alter table profiles.creator_public_networks
  drop constraint creator_public_networks_figures_source;
alter table profiles.creator_public_networks
  add constraint creator_public_networks_figures_source
  check (figures_source in ('declared', 'agent_observed', 'official_api', 'official_api_stale'));

-- EC-SAD-03-4: an observed or official figure is always dated
alter table profiles.creator_public_networks
  drop constraint creator_public_networks_observed_dated;
alter table profiles.creator_public_networks
  add constraint creator_public_networks_observed_dated
  check (figures_source = 'declared' or figures_measured_at is not null);

-- 2. The role influx_audience_definer (modele §3, EC-SAD-01-2; 03 P7; pattern of 0438 §4) ---------------

set createrole_self_grant = '';
do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'influx_audience_definer') then
    create role influx_audience_definer with nologin noinherit;
  end if;
  alter role influx_audience_definer with nologin noinherit;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_audience_definer' and rolsuper) then
    raise exception 'role influx_audience_definer is SUPERUSER: refuse to continue (03 P7)';
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_audience_definer' and rolbypassrls) then
    alter role influx_audience_definer with nobypassrls;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_audience_definer' and rolreplication) then
    alter role influx_audience_definer with noreplication;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_audience_definer' and rolcreatedb) then
    alter role influx_audience_definer with nocreatedb;
  end if;
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_audience_definer' and rolcreaterole) then
    alter role influx_audience_definer with nocreaterole;
  end if;
end
$$;
reset createrole_self_grant;

comment on role influx_audience_definer is
  '0457 (SAD, sad/modele.md §3, §5, EC-SAD-01-2): owner of social.shareable_line_audience (the '
  'audience of a line a brand may see) and verification.official_line_figures (the figures of the '
  'official audience badge of a line); reads by policy only, executes no SECURITY DEFINER function of '
  'another owner; NOLOGIN NOINHERIT, never BYPASSRLS, no member, no membership.';

-- 3. The reads of influx_audience_definer, a policy each, and the USAGE of its callers ----------------

grant usage on schema social, profiles, reference, verification to influx_audience_definer;

grant select (social_account_id, dimension, is_shared_with_brands, includes_official_api)
  on social.audience_sharing_consents to influx_audience_definer;
drop policy if exists audience_sharing_consents_audience_definer_select
  on social.audience_sharing_consents;
create policy audience_sharing_consents_audience_definer_select on social.audience_sharing_consents
  for select to influx_audience_definer
  using (true);

grant select (id, connection_id, social_account_id, dimension, availability, provenance, distribution,
              collected_at, retention_expires_at)
  on social.audience_demographics_snapshots to influx_audience_definer;
drop policy if exists audience_demographics_snapshots_audience_definer_select
  on social.audience_demographics_snapshots;
create policy audience_demographics_snapshots_audience_definer_select
  on social.audience_demographics_snapshots
  for select to influx_audience_definer
  using (true);

grant select (id, status) on social.connections to influx_audience_definer;
drop policy if exists connections_audience_definer_select on social.connections;
create policy connections_audience_definer_select on social.connections
  for select to influx_audience_definer
  using (true);

grant select (social_account_id, slot, country_code, share_percent, created_at)
  on profiles.creator_audience_countries to influx_audience_definer;
drop policy if exists creator_audience_countries_audience_definer_select
  on profiles.creator_audience_countries;
create policy creator_audience_countries_audience_definer_select on profiles.creator_audience_countries
  for select to influx_audience_definer
  using (true);

grant select (social_account_id, age_band_code, share_percent, created_at)
  on profiles.creator_audience_ages to influx_audience_definer;
drop policy if exists creator_audience_ages_audience_definer_select on profiles.creator_audience_ages;
create policy creator_audience_ages_audience_definer_select on profiles.creator_audience_ages
  for select to influx_audience_definer
  using (true);

grant select (social_account_id, gender_code, share_percent, created_at)
  on profiles.creator_audience_genders to influx_audience_definer;
drop policy if exists creator_audience_genders_audience_definer_select
  on profiles.creator_audience_genders;
create policy creator_audience_genders_audience_definer_select on profiles.creator_audience_genders
  for select to influx_audience_definer
  using (true);

grant select (code) on reference.countries to influx_audience_definer;
drop policy if exists countries_read_audience_definer on reference.countries;
create policy countries_read_audience_definer on reference.countries
  for select to influx_audience_definer
  using (true);

grant select (code, min_age) on reference.age_bands to influx_audience_definer;
drop policy if exists age_bands_read_audience_definer on reference.age_bands;
create policy age_bands_read_audience_definer on reference.age_bands
  for select to influx_audience_definer
  using (true);

-- modele §5: the official audience badges only, never a manual one nor a piece (T9.6-O)
grant select (id, social_account_id, level, evidence_source, state, granted_at, observed_followers,
              observed_posts_last_30_days, observed_avg_comments, observed_period_end,
              findings_erased_at)
  on verification.badges to influx_audience_definer;
drop policy if exists badges_audience_definer_select_official on verification.badges;
create policy badges_audience_definer_select_official on verification.badges
  for select to influx_audience_definer
  using (level = 'audience_verified' and evidence_source = 'official_api');

-- the owner of the derivations calls the rule (no table right in social); influx_intro_owner: line 04
grant usage on schema social to influx_identity_definer;

-- 4. The rule (modele §3) and the official figures (modele §5), as influx_audience_definer -------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_audience_definer',
                 current_user);
end
$$;
grant create on schema social, verification to influx_audience_definer;
set role influx_audience_definer;

create or replace function social.shareable_line_audience(p_social_account_id uuid)
returns table (
  dimension      text,
  slot           smallint,
  code           text,
  share_bp       integer,
  share_percent  integer,
  source         text,
  measured_at    timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with consent as (
    -- the dimensions the creator shares (an absent row reads false); audience_other is never projected
    select case c.dimension
             when 'audience_country' then 'country'
             when 'audience_age'     then 'age'
             else 'gender'
           end as dimension,
           c.includes_official_api
      from social.audience_sharing_consents c
     where c.social_account_id = p_social_account_id
       and c.is_shared_with_brands
       and c.dimension in ('audience_country', 'audience_age', 'audience_gender')
  ),
  latest as (
    -- the latest snapshot of each dimension, whatever its availability
    select distinct on (d.dimension)
           d.dimension, d.availability, d.provenance, d.distribution, d.collected_at,
           d.retention_expires_at, d.connection_id
      from social.audience_demographics_snapshots d
     where d.social_account_id = p_social_account_id
       and d.dimension in ('country', 'age', 'gender')
     order by d.dimension, d.collected_at desc, d.id desc
  ),
  official as (
    -- the API: shared, included, available, official, retained, from a live connection
    select l.dimension, l.distribution, l.collected_at
      from latest l
      join consent k on k.dimension = l.dimension and k.includes_official_api
      join social.connections n on n.id = l.connection_id
     where l.availability = 'available'
       and l.provenance in ('official_api_data', 'official_api_analytics')
       and (l.retention_expires_at is null or l.retention_expires_at > pg_catalog.now())
       and n.status not in ('disconnected', 'revoked', 'suspended_by_admin')
       and pg_catalog.jsonb_typeof(l.distribution) = 'array'
  ),
  official_entry as (
    select x.dimension, x.code, x.share_bp, x.collected_at
      from (select o.dimension,
                   e.value ->> 'code' as code,
                   case when (e.value ->> 'shareBp') ~ '^[0-9]{1,5}$'
                        then (e.value ->> 'shareBp')::integer
                   end as share_bp,
                   o.collected_at
              from official o
              cross join lateral pg_catalog.jsonb_array_elements(o.distribution) e
             where pg_catalog.jsonb_typeof(e.value) = 'object') x
     where x.code is not null
       and x.share_bp is not null
       and x.share_bp <= 10000
  ),
  official_country as (
    -- one share per known country; main = the largest share, ties by code; 4 others at most
    select y.code, y.share_bp, y.collected_at,
           (pg_catalog.row_number() over (order by y.share_bp desc, y.code) - 1)::smallint as slot
      from (select distinct on (e.code) e.code, e.share_bp, e.collected_at
              from official_entry e
             where e.dimension = 'country'
               and exists (select 1 from reference.countries r where r.code = e.code)
             order by e.code, e.share_bp desc) y
  ),
  official_row as (
    select 'country'::text as dimension, c.slot, c.code, c.share_bp, c.collected_at
      from official_country c
     where c.slot <= 4
    union all
    -- D15: 18 and over only, an unknown code ignored
    (select distinct on (e.code) 'age'::text, null::smallint, e.code, e.share_bp, e.collected_at
       from official_entry e
       join reference.age_bands b on b.code = e.code and b.min_age >= 18
      where e.dimension = 'age'
      order by e.code, e.share_bp desc)
    union all
    (select distinct on (e.code) 'gender'::text, null::smallint, e.code, e.share_bp, e.collected_at
       from official_entry e
      where e.dimension = 'gender'
        and e.code in ('female', 'male')
      order by e.code, e.share_bp desc)
  ),
  declared_row as (
    select 'country'::text as dimension, c.slot::smallint as slot, c.country_code::text as code,
           c.share_percent::integer as share_percent, c.created_at
      from profiles.creator_audience_countries c
     where c.social_account_id = p_social_account_id
    union all
    select 'age'::text, null::smallint, a.age_band_code::text, a.share_percent::integer, a.created_at
      from profiles.creator_audience_ages a
     where a.social_account_id = p_social_account_id
    union all
    select 'gender'::text, null::smallint, g.gender_code::text, g.share_percent::integer, g.created_at
      from profiles.creator_audience_genders g
     where g.social_account_id = p_social_account_id
  )
  select r.dimension, r.slot, r.code, r.share_bp, r.share_bp / 100, 'official_api'::text,
         r.collected_at
    from official_row r
  union all
  -- EC-SAD-03-7: a declared share has no basis points; none is computed (T16.1), the share typed is
  -- served as is in share_percent
  select d.dimension, d.slot, d.code, null::integer, d.share_percent, 'declared'::text, d.created_at
    from declared_row d
    join consent k on k.dimension = d.dimension
   where not exists (select 1 from official_row r where r.dimension = d.dimension)
$$;

comment on function social.shareable_line_audience(uuid) is
  'SAD (0457; modele §3; 04 RG-CONF09 to RG-CONF11): the audience of ONE line a brand may see, one '
  'source per dimension (country, age, gender): the API when the dimension is shared, '
  'includes_official_api, its latest snapshot available, official and retained, from a live '
  'connection, and at least one valid row (EC-SAD-03-2); otherwise the shared declared data (D116); '
  'otherwise no row (never 0). Rows: dimension, slot (country: 0 = main), code, share_bp (the API '
  'only; null for a declared share, EC-SAD-03-7), share_percent (API: floor of share_bp / 100, '
  'EC-SAD-03-1; declared: the share typed), source (official_api | declared), measured_at. API countries: '
  'known codes, main = the largest share (ties by code), 4 others; ages 18+ only (D15); genders female '
  'and male. SECURITY DEFINER owned by influx_audience_definer (reads by policy, executes no definer '
  'function of another owner), empty search_path; EXECUTE for influx_identity_definer (the '
  'derivation) and influx_intro_owner (Couche I, line 04) only.';

revoke all on function social.shareable_line_audience(uuid)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
grant execute on function social.shareable_line_audience(uuid)
   to influx_identity_definer, influx_intro_owner;

create or replace function verification.official_line_figures(p_social_account_id uuid)
returns table (
  followers    bigint,
  posts        integer,
  comments     bigint,
  source       text,
  measured_at  timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.observed_followers, b.observed_posts_last_30_days, b.observed_avg_comments,
         case when b.state = 'active' then 'official_api' else 'official_api_stale' end,
         coalesce(b.observed_period_end::timestamp at time zone 'UTC', b.granted_at)
    from verification.badges b
   where b.social_account_id = p_social_account_id
     and b.level = 'audience_verified'
     and b.evidence_source = 'official_api'
     and b.state in ('active', 'to_refresh')
     and b.findings_erased_at is null
   order by (b.state = 'active') desc, b.granted_at desc, b.id desc
   limit 1
$$;

comment on function verification.official_line_figures(uuid) is
  'SAD (0457; modele §5; 04 RG-CONF02; D123): the figures of the official "Audience verified" badge of '
  'ONE line (evidence official_api, findings not erased): followers, posts over 30 days, average '
  'comments, source official_api (active) or official_api_stale (to_refresh), date of the reading '
  '(observed_period_end at 00:00 UTC, granted_at when absent, EC-SAD-03-4); no row otherwise (expired, '
  'to_reconfirm, revoked: RG-CONF02 falls back). SECURITY DEFINER owned by influx_audience_definer '
  '(policy badges_audience_definer_select_official), empty search_path; EXECUTE for '
  'influx_identity_definer only.';

revoke all on function verification.official_line_figures(uuid)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
grant execute on function verification.official_line_figures(uuid) to influx_identity_definer;

reset role;
revoke create on schema social, verification from influx_audience_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_audience_definer', current_user);
end
$$;

-- 5. The two derivations recreated, as influx_identity_definer (same signatures, same grants) -----------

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

  -- SAD (modele §3): the shareable audience of the line, one source per dimension, no row for a
  -- dimension not shared (CL-C1); RG58 (B5 D1): the other countries and the age bands in share
  -- bands, a share under 10 absent
  with r as (
    select a.dimension, a.slot, a.code, a.share_percent
      from social.shareable_line_audience(p_social_account_id) a
  )
  select (select r.code from r where r.dimension = 'country' and r.slot = 0),
         (select r.share_percent from r where r.dimension = 'country' and r.slot = 0),
         (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                            'dimension', b.dimension, 'code', b.bucket, 'shareBand', b.share_band)
                          order by b.dimension, b.bucket), '[]'::jsonb)
            from (select r.dimension, r.code as bucket,
                         profiles.audience_share_band(r.share_percent) as share_band
                    from r
                   where (r.dimension = 'country' and r.slot > 0) or r.dimension = 'age') b
           where b.share_band is not null),
         (select pg_catalog.sum(r.share_percent) filter (where r.code = 'female')
            from r where r.dimension = 'gender'),
         (select pg_catalog.sum(r.share_percent) filter (where r.code = 'male')
            from r where r.dimension = 'gender'),
         (select pg_catalog.count(*) from r where r.dimension = 'gender')
    into v_country, v_share, v_bands, v_female, v_male, v_genders;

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
  'D110 (0350), SAD (0457; modele §3; 07 RG56 to RG61; B5 D1 to D6): (re)writes the audience of ONE '
  'line in share bands on its row of creator_public_networks (main country and its band, gender band, '
  'the other countries and the age bands, a share under 10 absent) from '
  'social.shareable_line_audience (API or declared per dimension, nothing for a dimension not shared), '
  'only when a value changes; when the line is primary, the storefront (creator_public_profiles.'
  'main_audience_*, creator_public_audience) with the same values. No value across lines. A line '
  'gone: nothing. SECURITY DEFINER owned by influx_identity_definer, empty search_path; NO EXECUTE for '
  'anyone (called by the derivations, the consent, snapshot and disconnection triggers, the reprises).';

create or replace function profiles.refresh_creator_public_network(p_social_account_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- RG-CONF02 (modele §5): the official badge of the line (official_api, official_api_stale), then the
  -- holding manual audience badge (agent_observed, policy _0225), then the declared line; RG22, RG45,
  -- RG114, RG115: each band is the active code whose bounds hold the value (bounds included, the last
  -- one open); no value, no band. RG39: the reach stays declared. RG48: an engagement band from an
  -- agent's observed engagement only.
  insert into profiles.creator_public_networks
    (social_account_id, account_id, network_code, is_primary, audience_band, reach_band,
     publication_frequency_code, comment_band, engagement_band, figures_source,
     figures_measured_at)
  select s.id, s.account_id, s.network_code, s.is_primary,
         (select b.code from reference.audience_bands b
           where (b.retired_at is null or b.retired_at > pg_catalog.now())
             and v.followers >= b.min_followers
             and (b.max_followers is null or v.followers <= b.max_followers)
           order by b.min_followers desc limit 1),
         (select b.code from reference.audience_bands b
           where (b.retired_at is null or b.retired_at > pg_catalog.now())
             and s.avg_reach_per_post >= b.min_followers
             and (b.max_followers is null or s.avg_reach_per_post <= b.max_followers)
           order by b.min_followers desc limit 1),
         (select f.code from reference.publication_frequencies f
           where (f.retired_at is null or f.retired_at > pg_catalog.now())
             and v.posts >= f.min_posts_30d
             and (f.max_posts_30d is null or v.posts <= f.max_posts_30d)
           order by f.min_posts_30d desc limit 1),
         (select c.code from reference.comment_bands c
           where (c.retired_at is null or c.retired_at > pg_catalog.now())
             and v.comments >= c.min_comments
             and (c.max_comments is null or v.comments <= c.max_comments)
           order by c.min_comments desc limit 1),
         (select e.code from reference.engagement_bands e
           where (e.retired_at is null or e.retired_at > pg_catalog.now())
             and v.engagement_bp >= e.min_rate_bp
             and (e.max_rate_bp is null or v.engagement_bp <= e.max_rate_bp)
           order by e.min_rate_bp desc limit 1),
         v.source,
         v.measured_at
    from profiles.creator_social_accounts s
    left join lateral (
      select f.followers, f.posts, f.comments, f.source, f.measured_at
        from verification.official_line_figures(s.id) f
       limit 1) o on true
    left join lateral (
      select m.granted_at, m.observed_followers, m.observed_posts_last_30_days,
             m.observed_avg_comments, m.observed_engagement_bp
        from verification.badges m
       where m.account_id = s.account_id
         and m.social_account_id = s.id
         and m.level = 'audience_verified'
         and m.state in ('active', 'to_refresh')
       order by m.granted_at desc
       limit 1) h on true
    cross join lateral (
      select case when o.source is not null then o.followers
                  when h.granted_at is not null then h.observed_followers
                  else s.followers_count end as followers,
             case when o.source is not null then o.posts
                  when h.granted_at is not null then h.observed_posts_last_30_days
                  else s.posts_last_30_days end as posts,
             case when o.source is not null then o.comments
                  when h.granted_at is not null then h.observed_avg_comments
                  else s.avg_comments_per_post end as comments,
             case when o.source is null and h.granted_at is not null
                  then h.observed_engagement_bp end as engagement_bp,
             case when o.source is not null then o.source
                  when h.granted_at is not null then 'agent_observed'
                  else 'declared' end as source,
             case when o.source is not null then o.measured_at
                  when h.granted_at is not null then h.granted_at
                  else s.figures_measured_at end as measured_at) v
   where s.id = p_social_account_id
  on conflict (social_account_id) do update
     set network_code               = excluded.network_code,
         is_primary                 = excluded.is_primary,
         audience_band              = excluded.audience_band,
         reach_band                 = excluded.reach_band,
         publication_frequency_code = excluded.publication_frequency_code,
         comment_band               = excluded.comment_band,
         engagement_band            = excluded.engagement_band,
         figures_source             = excluded.figures_source,
         figures_measured_at        = excluded.figures_measured_at;
end
$$;

comment on function profiles.refresh_creator_public_network(uuid) is
  '0218, 0225, SAD (0457; modele §5; 04 RG-CONF02; 07 RG22, RG45, RG48, RG114, RG115; 08 RG20, RG39): '
  '(re)writes the row of creator_public_networks of one line. The official audience badge of the line '
  '(verification.official_line_figures): followers, posts and comments of the API, source official_api '
  '(active) or official_api_stale (to_refresh), date of the reading, no engagement band; otherwise a '
  'holding manual audience badge (active, to_refresh): the observed figures and engagement, source '
  'agent_observed, date granted_at; otherwise the declared figures, source declared, the declared date, '
  'no engagement band. Reach always declared. Bands by comparison with the active bounds of '
  'reference.*_bands, never a computation; no exact value written. SECURITY DEFINER owned by '
  'influx_identity_definer, empty search_path; EXECUTE for influx_verification_definer only (the '
  'audience grant); the derivations, the official badge trigger and the reprises call it as its owner.';

revoke all on function profiles.refresh_creator_public_line_audience(uuid)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
revoke all on function profiles.refresh_creator_public_network(uuid)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
grant execute on function profiles.refresh_creator_public_network(uuid)
   to influx_verification_definer;

reset role;
revoke create on schema profiles from influx_identity_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 6. The triggers (modele §2, §3, §5) --------------------------------------------------------------------
-- Created by the owner of the table (CREATE TRIGGER requires EXECUTE on the function: created first,
-- then the trigger, then REVOKE and the owner change, as 0423 section 4.2 and 0456 section 5).

-- 6.1 a dead connection ends the inclusion of the API (modele §2, EC-SAD-03-5)
create or replace function social.end_official_sharing_on_disconnect()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row      record;
  v_event    bigint;
  v_network  text;
  v_changed  text[] := '{}';
begin
  select s.network_code into v_network
    from profiles.creator_social_accounts s
   where s.id = new.social_account_id;

  for v_row in
    select c.dimension, c.account_id, c.is_shared_with_brands
      from social.audience_sharing_consents c
     where c.social_account_id = new.social_account_id
       and c.includes_official_api
     order by c.dimension
       for update
  loop
    insert into social.audience_sharing_consent_events (
      account_id, social_account_id, network_code, dimension, is_shared_with_brands,
      includes_official_api, source
    ) values (
      v_row.account_id, new.social_account_id, coalesce(v_network, new.network_code),
      v_row.dimension, v_row.is_shared_with_brands, false, 'oauth_disconnect'
    )
    returning id into v_event;

    -- the line is refreshed by audience_sharing_consents_derive_line (0456)
    update social.audience_sharing_consents c
       set includes_official_api = false,
           last_event_id         = v_event
     where c.social_account_id = new.social_account_id
       and c.dimension = v_row.dimension;

    v_changed := v_changed || v_row.dimension;
  end loop;

  if pg_catalog.cardinality(v_changed) > 0 then
    perform audit.append(
      'social.audience_consent_changed',
      'creator_social_account',
      new.social_account_id,
      pg_catalog.jsonb_build_object(
        'networkCode', coalesce(v_network, new.network_code),
        'dimensions', pg_catalog.to_jsonb(v_changed),
        'source', 'oauth_disconnect'
      )
    );
  end if;
  return null;
end
$$;

comment on function social.end_official_sharing_on_disconnect() is
  'SAD (0457; modele §2; 04 RG-CONF07): AFTER UPDATE OF status on social.connections, the connection '
  'turned disconnected, revoked or suspended_by_admin: every consent of its line including the API '
  'passes to includes_official_api = false (shared kept), one oauth_disconnect event each, one audit '
  'social.audience_consent_changed (network code, dimension codes, source; never a value); the line is '
  'refreshed by the consent trigger (declared data served if shared). SECURITY DEFINER owned by '
  'influx_social_definer, empty search_path; no EXECUTE for anyone.';

drop trigger if exists connections_end_official_sharing on social.connections;
create trigger connections_end_official_sharing
  after update of status on social.connections
  for each row
  when (new.status in ('disconnected', 'revoked', 'suspended_by_admin')
        and old.status is distinct from new.status)
  execute function social.end_official_sharing_on_disconnect();

revoke all on function social.end_official_sharing_on_disconnect()
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;

-- 6.2 a snapshot written or deleted refreshes the lines it touches (modele §3)
create or replace function profiles.derive_line_audience_after_snapshots()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_line  uuid;
begin
  for v_line in
    select distinct x.social_account_id
      from changed_snapshots x
     where x.dimension in ('country', 'age', 'gender')
     order by x.social_account_id
  loop
    perform profiles.refresh_creator_public_line_audience(v_line);
  end loop;
  return null;
end
$$;

comment on function profiles.derive_line_audience_after_snapshots() is
  'SAD (0457; modele §3): AFTER INSERT and AFTER DELETE statement triggers on '
  'social.audience_demographics_snapshots (transition table changed_snapshots: the sync of 0417, the '
  'purges of 0415, the erasure, a cascade): profiles.refresh_creator_public_line_audience of each line '
  'touched on a projected dimension, in the same transaction. SECURITY DEFINER owned by '
  'influx_identity_definer, empty search_path; no EXECUTE for anyone.';

drop trigger if exists audience_demographics_snapshots_derive_line_insert
  on social.audience_demographics_snapshots;
create trigger audience_demographics_snapshots_derive_line_insert
  after insert on social.audience_demographics_snapshots
  referencing new table as changed_snapshots
  for each statement execute function profiles.derive_line_audience_after_snapshots();

drop trigger if exists audience_demographics_snapshots_derive_line_delete
  on social.audience_demographics_snapshots;
create trigger audience_demographics_snapshots_derive_line_delete
  after delete on social.audience_demographics_snapshots
  referencing old table as changed_snapshots
  for each statement execute function profiles.derive_line_audience_after_snapshots();

revoke all on function profiles.derive_line_audience_after_snapshots()
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;

-- 6.3 an official audience badge written refreshes the figures of its line (modele §5)
create or replace function profiles.derive_public_network_after_official_badge()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if new.social_account_id is not null then
    perform profiles.refresh_creator_public_network(new.social_account_id);
  end if;
  return null;
end
$$;

comment on function profiles.derive_public_network_after_official_badge() is
  'SAD (0457; modele §5): AFTER INSERT OR UPDATE of the state, figures, period, grant or erasure of an '
  'official audience badge (evidence official_api, level audience_verified) on verification.badges: '
  'profiles.refresh_creator_public_network of its line (official_api, official_api_stale, then '
  'RG-CONF02). SECURITY DEFINER owned by influx_identity_definer, empty search_path; no EXECUTE for '
  'anyone.';

drop trigger if exists badges_derive_official_network on verification.badges;
create trigger badges_derive_official_network
  after insert or update of state, observed_followers, observed_posts_last_30_days,
    observed_avg_comments, observed_period_end, granted_at, findings_erased_at
  on verification.badges
  for each row
  when (new.evidence_source = 'official_api' and new.level = 'audience_verified')
  execute function profiles.derive_public_network_after_official_badge();

revoke all on function profiles.derive_public_network_after_official_badge()
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;

-- 6.4 the owner changes
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
  execute format('grant %I to %I with inherit false, set true', 'influx_identity_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;
grant create on schema profiles to influx_identity_definer;
alter function social.end_official_sharing_on_disconnect() owner to influx_social_definer;
alter function profiles.derive_line_audience_after_snapshots() owner to influx_identity_definer;
alter function profiles.derive_public_network_after_official_badge() owner to influx_identity_definer;
revoke create on schema social from influx_social_definer;
revoke create on schema profiles from influx_identity_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 7. Reprise: every line derived again, as the owner (EC-SAD-03-6; replayed by db-tests/social-schema) --
set role influx_identity_definer;
-- <reprise>
do $$
declare
  v_row  record;
begin
  for v_row in select s.id from profiles.creator_social_accounts s order by s.id loop
    perform profiles.refresh_creator_public_network(v_row.id);
    perform profiles.refresh_creator_public_line_audience(v_row.id);
  end loop;
end
$$;
-- </reprise>
reset role;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 8. End-state assertions --------------------------------------------------------------------------------

do $$
declare
  v_fn  record;
begin
  -- owners: the rule, the official figures, the triggers
  for v_fn in
    select * from (values
      ('social.shareable_line_audience(uuid)', 'influx_audience_definer'),
      ('verification.official_line_figures(uuid)', 'influx_audience_definer'),
      ('profiles.refresh_creator_public_line_audience(uuid)', 'influx_identity_definer'),
      ('profiles.refresh_creator_public_network(uuid)', 'influx_identity_definer'),
      ('social.end_official_sharing_on_disconnect()', 'influx_social_definer'),
      ('profiles.derive_line_audience_after_snapshots()', 'influx_identity_definer'),
      ('profiles.derive_public_network_after_official_badge()', 'influx_identity_definer')
    ) f (signature, owner)
  loop
    if not exists (select 1 from pg_catalog.pg_proc p
                    where p.oid = v_fn.signature::regprocedure
                      and p.prosecdef
                      and pg_catalog.pg_get_userbyid(p.proowner) = v_fn.owner
                      and p.proconfig @> array['search_path=""']::text[]) then
      raise exception '0457: % is not SECURITY DEFINER owned by % with an empty search_path',
        v_fn.signature, v_fn.owner;
    end if;
  end loop;

  -- executors: the rule for the identity owner and the introduction owner only; the official figures
  -- for the identity owner only; the line derivation and the triggers for nobody
  if not has_function_privilege('influx_identity_definer', 'social.shareable_line_audience(uuid)', 'EXECUTE')
     or not has_function_privilege('influx_intro_owner', 'social.shareable_line_audience(uuid)', 'EXECUTE')
     or not has_function_privilege('influx_identity_definer', 'verification.official_line_figures(uuid)', 'EXECUTE')
     or not has_schema_privilege('influx_identity_definer', 'social', 'USAGE') then
    raise exception '0457: a caller of the rule or of the official figures lacks its right';
  end if;
  if exists (
       select 1
         from (values ('anon'), ('authenticated'), ('service_role'), ('influx_advertiser'),
                      ('influx_creator'), ('influx_agent'), ('influx_admin')) r (role)
        cross join (values ('social.shareable_line_audience(uuid)'),
                           ('verification.official_line_figures(uuid)'),
                           ('profiles.refresh_creator_public_line_audience(uuid)'),
                           ('social.end_official_sharing_on_disconnect()'),
                           ('profiles.derive_line_audience_after_snapshots()'),
                           ('profiles.derive_public_network_after_official_badge()')) f (signature)
        where has_function_privilege(r.role, f.signature, 'EXECUTE')) then
    raise exception '0457: a member, internal or API role executes a function of 0457';
  end if;

  -- modele §3, EC-SAD-01-2: the owner of the rule is NOLOGIN NOINHERIT, never BYPASSRLS, member of
  -- nothing, with no member but the ADMIN-only migration role, and no CREATE left
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_audience_definer'
                and (r.rolsuper or r.rolbypassrls or r.rolcanlogin or r.rolinherit
                     or r.rolcreaterole or r.rolcreatedb or r.rolreplication)) then
    raise exception '0457: influx_audience_definer is not NOLOGIN NOINHERIT NOBYPASSRLS';
  end if;
  if exists (select 1 from pg_catalog.pg_auth_members m
              where m.member = 'influx_audience_definer'::regrole) then
    raise exception '0457: influx_audience_definer holds a membership';
  end if;
  if exists (select 1 from pg_catalog.pg_auth_members m
              where m.roleid = 'influx_audience_definer'::regrole
                and not (m.member = current_user::regrole and m.admin_option
                         and not m.inherit_option and not m.set_option)) then
    raise exception '0457: influx_audience_definer has a member but the ADMIN-only migration role';
  end if;
  if pg_catalog.has_schema_privilege('influx_audience_definer', 'social', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_audience_definer', 'verification', 'CREATE') then
    raise exception '0457: influx_audience_definer kept CREATE on social or verification';
  end if;

  -- modele §7: the owner of the rule executes no SECURITY DEFINER function of another owner
  if exists (select 1 from pg_catalog.pg_proc f
              where f.prosecdef
                and f.proowner <> 'influx_audience_definer'::regrole
                and pg_catalog.has_schema_privilege('influx_audience_definer', f.pronamespace, 'USAGE')
                and pg_catalog.has_function_privilege('influx_audience_definer', f.oid, 'EXECUTE')) then
    raise exception '0457: influx_audience_definer executes a SECURITY DEFINER function of another owner';
  end if;

  -- modele §7, T9.6-O: no role reached from influx_advertiser, door after door, executes a function of
  -- influx_social_definer nor of influx_verification_definer (the piece of verification.evidence_files
  -- stays out of reach)
  if exists (
       with recursive reach (role) as (
         select 'influx_advertiser'::regrole::oid
         union
         select step.role from reach cross join lateral (
           select f.proowner as role from pg_catalog.pg_proc f
            where f.prosecdef
              and pg_catalog.has_function_privilege(reach.role, f.oid, 'EXECUTE')
              and pg_catalog.has_schema_privilege(reach.role, f.pronamespace, 'USAGE')
           union all
           select m.roleid from pg_catalog.pg_auth_members m where m.member = reach.role
         ) step
       )
       select 1 from reach
        where reach.role in ('influx_social_definer'::regrole, 'influx_verification_definer'::regrole)) then
    raise exception '0457: the advertiser reaches influx_social_definer or influx_verification_definer';
  end if;

  -- invariant 6: nothing for influx_advertiser on social or the declared audience
  if has_schema_privilege('influx_advertiser', 'social', 'USAGE')
     or has_any_column_privilege('influx_advertiser', 'profiles.creator_audience_countries', 'SELECT')
     or has_any_column_privilege('influx_advertiser', 'profiles.creator_audience_ages', 'SELECT')
     or has_any_column_privilege('influx_advertiser', 'profiles.creator_audience_genders', 'SELECT') then
    raise exception '0457: influx_advertiser holds a right on social or the declared audience';
  end if;

  -- D15: no projected age band under 18
  if exists (select 1
               from profiles.creator_public_networks n
              cross join lateral pg_catalog.jsonb_array_elements(n.audience_bands) e
              where e ->> 'dimension' = 'age'
                and not exists (select 1 from reference.age_bands b
                                 where b.code = e ->> 'code' and b.min_age >= 18))
     or exists (select 1
                  from profiles.creator_public_audience a
                 where a.dimension = 'age'
                   and not exists (select 1 from reference.age_bands b
                                    where b.code = a.bucket and b.min_age >= 18)) then
    raise exception '0457: an age band under 18 is projected';
  end if;

  -- CL-C1: no projected dimension without a shared consent of its line
  if exists (
       select 1
         from profiles.creator_public_networks n
        where ((n.main_audience_country is not null
                or exists (select 1 from pg_catalog.jsonb_array_elements(n.audience_bands) e
                            where e ->> 'dimension' = 'country'))
               and not exists (select 1 from social.audience_sharing_consents c
                                where c.social_account_id = n.social_account_id
                                  and c.dimension = 'audience_country'
                                  and c.is_shared_with_brands))
           or (exists (select 1 from pg_catalog.jsonb_array_elements(n.audience_bands) e
                        where e ->> 'dimension' = 'age')
               and not exists (select 1 from social.audience_sharing_consents c
                                where c.social_account_id = n.social_account_id
                                  and c.dimension = 'audience_age'
                                  and c.is_shared_with_brands))
           or (n.audience_gender_band is not null
               and not exists (select 1 from social.audience_sharing_consents c
                                where c.social_account_id = n.social_account_id
                                  and c.dimension = 'audience_gender'
                                  and c.is_shared_with_brands))) then
    raise exception '0457: a projected audience dimension has no shared consent (CL-C1)';
  end if;
end
$$;
