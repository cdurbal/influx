-- =============================================================================
-- 0427_matching_revealed_party_reads
-- -----------------------------------------------------------------------------
-- Lot 4 / L4D, line 02 (jalons/l4d/02.md; jalons/l4d/modele.md §3, which PREVAILS for every name;
-- 13 RG76, RG77; 10 RG79; D46). What each party of a REVEALED introduction reads of the other, and of
-- that introduction alone. Signalled I-4 (03): one new definer, grants by column, two policies.
--
-- 1. What influx_intro_owner reads after a reveal, each under a policy of its own whose predicate
--    carries the reveal (identity_revealed_at is not null) between the session's account and the
--    account read, never a received parameter:
--    1.1 the brand reads the creator's network lines (layer I of 07 RG41 to RG47): network,
--        pseudonym, handle, link, figures with their source and their date;
--    1.2 the creator reads the brand's contact first name (03 C(9)), and nothing else new.
-- 2. matching.read_revealed_party(uuid) (modele §3): for a party, on its side, of a revealed
--    introduction. The brand: one row per network line of the creator (zero to n). The creator: one
--    row, the interlocutor's first name. Never an e-mail, a phone, a contact page, a legal name nor an
--    account id (10 RG79; D46). Every refusal: 42501 introduction_forbidden.
-- 3. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): influx_advertiser and influx_creator gain EXECUTE on
-- matching.read_revealed_party(uuid). influx_intro_owner: SELECT (account_id, network_code,
-- is_primary, handle, pseudonym, profile_url, followers_count, posts_last_30_days,
-- avg_comments_per_post, avg_reach_per_post, engagement_rate_bp, figures_source,
-- figures_measured_at, created_at) on profiles.creator_social_accounts under
-- creator_social_accounts_intro_owner_revealed_select; SELECT (account_id, contact_first_name) on
-- profiles.advertiser_contact_details under advertiser_contact_details_intro_owner_revealed_select.
-- Nothing to influx_advertiser on profiles.creator_% (0217, T1-R by name unchanged); nothing to
-- influx_creator on profiles.advertiser_contact_details; nothing to influx_intro_owner on
-- creator_identities, the exact audience, the history of the figures, the refused sectors, nor the
-- brand's contact e-mail, phone or page. The anonymised search objects and 0408 are untouched.
--
-- EC-L4D-02 (micro-gaps, the safest choice):
--   EC-L4D-02-1  T1-R by reach (profiles-creator-identity.test.ts) gains ONE couple, guarded apart
--                from its exceptions: this door reaching creator_social_accounts alone, under a
--                policy of its owner that carries the reveal; layer N stays never excepted.
--   EC-L4D-02-2  the other party erased (identity.accounts.status = 'deleted'): the brand reads zero
--                lines, the creator a row whose first name is NULL; the reveal itself is not denied.
--   EC-L4D-02-3  the read is not journalled, as read_invitation() of 0426: a party reading the
--                layer the reveal opened to it is not a privileged read (03 P6); the reveal is.
--   EC-L4D-02-4  the row adds introduction_id and side, and flat columns of the other party, each
--                NULL on the other side (the model of 0426's invitation).
--
-- ROLLBACK: drop function matching.read_revealed_party(uuid); drop the policies
-- creator_social_accounts_intro_owner_revealed_select,
-- advertiser_contact_details_intro_owner_revealed_select; revoke the column grants of 1.
-- =============================================================================

-- 1. What influx_intro_owner reads after a reveal (modele §3) -----------------------------------------

-- 1.1 the creator's network lines, for a brand session revealed with that creator
grant select (account_id, network_code, is_primary, handle, pseudonym, profile_url, followers_count,
              posts_last_30_days, avg_comments_per_post, avg_reach_per_post, engagement_rate_bp,
              figures_source, figures_measured_at, created_at)
   on profiles.creator_social_accounts to influx_intro_owner;

drop policy if exists creator_social_accounts_intro_owner_revealed_select
  on profiles.creator_social_accounts;
create policy creator_social_accounts_intro_owner_revealed_select
  on profiles.creator_social_accounts
  for select to influx_intro_owner
  using ((select influx.current_account_role()) = 'advertiser'
         and exists (select 1 from matching.introductions i
                      where i.creator_account_id = creator_social_accounts.account_id
                        and i.advertiser_account_id = (select influx.current_account_id())
                        and i.identity_revealed_at is not null));

-- 1.2 the brand's contact first name, for a creator session revealed with that brand
grant select (account_id, contact_first_name)
   on profiles.advertiser_contact_details to influx_intro_owner;

drop policy if exists advertiser_contact_details_intro_owner_revealed_select
  on profiles.advertiser_contact_details;
create policy advertiser_contact_details_intro_owner_revealed_select
  on profiles.advertiser_contact_details
  for select to influx_intro_owner
  using ((select influx.current_account_role()) = 'creator'
         and exists (select 1 from matching.introductions i
                      where i.advertiser_account_id = advertiser_contact_details.account_id
                        and i.creator_account_id = (select influx.current_account_id())
                        and i.identity_revealed_at is not null));

-- 2. The function, created as its owner ---------------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

-- 2. The revealed party (modele §3; 13 RG76, RG77; 10 RG79) -------------------------------------------
create or replace function matching.read_revealed_party(p_introduction_id uuid)
returns table (
  introduction_id          uuid,
  side                     matching.party_side,
  interlocutor_first_name  text,
  network_code             text,
  is_primary               boolean,
  handle                   text,
  pseudonym                text,
  profile_url              text,
  followers_count          bigint,
  posts_last_30_days       integer,
  avg_comments_per_post    bigint,
  avg_reach_per_post       bigint,
  engagement_rate_bp       integer,
  figures_source           text,
  figures_measured_at      timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_account     uuid := influx.current_account_id();
  v_role        identity.account_role := influx.current_account_role();
  v_side        matching.party_side;
  v_intro       record;
  v_first_name  text;
begin
  -- a member session holding its role (03 C(18)); one answer for everything refused
  if v_account is null or v_role is null or v_role not in ('advertiser', 'creator')
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;
  v_side := v_role::text::matching.party_side;

  -- a party, on its side, of an introduction revealed (unknown, foreign, not yet revealed: the same
  -- refusal); the policies of 1 judge the reveal again, row by row
  select i.id, i.advertiser_account_id, i.creator_account_id
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     and i.identity_revealed_at is not null
     and v_account = case when v_side = 'advertiser' then i.advertiser_account_id
                          else i.creator_account_id end;
  if not found then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  if v_side = 'advertiser' then
    -- the brand: the creator's network lines, primary first (07 RG41 to RG47, layer I)
    return query
      select v_intro.id, v_side, null::text,
             s.network_code, s.is_primary, s.handle, s.pseudonym, s.profile_url,
             s.followers_count, s.posts_last_30_days, s.avg_comments_per_post,
             s.avg_reach_per_post, s.engagement_rate_bp, s.figures_source, s.figures_measured_at
        from profiles.creator_social_accounts s
        join identity.accounts a on a.id = s.account_id and a.status <> 'deleted'
       where s.account_id = v_intro.creator_account_id
       order by s.is_primary desc, s.network_code, s.created_at, s.handle;
    return;
  end if;

  -- the creator: the brand's contact first name alone (03 C(9))
  select d.contact_first_name
    into v_first_name
    from profiles.advertiser_contact_details d
    join identity.accounts a on a.id = d.account_id and a.status <> 'deleted'
   where d.account_id = v_intro.advertiser_account_id;

  return query
    select v_intro.id, v_side, v_first_name,
           null::text, null::boolean, null::text, null::text, null::text,
           null::bigint, null::integer, null::bigint, null::bigint, null::integer,
           null::text, null::timestamptz;
end
$$;

revoke all on function matching.read_revealed_party(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.read_revealed_party(uuid) to influx_advertiser, influx_creator;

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
  c_dynamic    constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_forbidden  constant text :=
    'account|email|phone|contact|address|postal|city|legal|amount|currency|budget|commission|website';
  c_never      constant text :=
    'creator_identities|creator_audience_|creator_network_metrics_history|creator_refused_sectors'
    || '|contact_email|contact_phone|contact_url';
begin
  -- owner, definer, empty search_path, no dynamic SQL, exact EXECUTE grantees
  if not exists (
       select 1 from pg_catalog.pg_proc p
        where p.oid = 'matching.read_revealed_party(uuid)'::regprocedure
          and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
          and p.prosecdef
          and p.provolatile = 's'
          and p.proconfig = array['search_path=""']
          and p.prosrc !~* c_dynamic
          and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                          order by pg_catalog.pg_get_userbyid(a.grantee))
                          from pg_catalog.aclexplode(
                                 coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                         where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
              = 'influx_advertiser,influx_creator') then
    raise exception '0427: read_revealed_party is not the static definer of influx_intro_owner executed by members alone';
  end if;

  -- its columns never name an account, a contact field, a legal name nor an amount; its body never
  -- names layer N, the exact audience, the history, the refused sectors nor a brand's coordinates
  if exists (select 1
               from pg_catalog.pg_proc p,
                    rows from (pg_catalog.unnest(p.proargnames),
                               pg_catalog.unnest(p.proargmodes)) as a (name, mode)
              where p.oid = 'matching.read_revealed_party(uuid)'::regprocedure
                and a.mode = 't'
                and a.name ~* c_forbidden) then
    raise exception '0427: read_revealed_party serves an account, a contact field, a legal name or an amount';
  end if;
  if exists (select 1 from pg_catalog.pg_proc p
              where p.oid = 'matching.read_revealed_party(uuid)'::regprocedure
                and p.prosrc ~* c_never) then
    raise exception '0427: read_revealed_party names a layer it never opens';
  end if;

  -- both policies carry the reveal between the session's account and the account read
  if (select count(*) from pg_catalog.pg_policies p
       where p.schemaname = 'profiles'
         and (p.tablename, p.policyname) in
             (('creator_social_accounts', 'creator_social_accounts_intro_owner_revealed_select'),
              ('advertiser_contact_details', 'advertiser_contact_details_intro_owner_revealed_select'))
         and p.cmd = 'SELECT'
         and p.roles = array['influx_intro_owner']::name[]
         and p.qual like '%identity_revealed_at IS NOT NULL%'
         and p.qual like '%current_account_id()%'
         and p.qual like '%current_account_role()%') <> 2 then
    raise exception '0427: a reveal policy does not carry the reveal of the session''s account';
  end if;

  -- what influx_intro_owner never reads: layer N, the exact audience, the history, the refused
  -- sectors, a brand's coordinates
  if exists (select 1
               from (values ('profiles.creator_identities'),
                            ('profiles.creator_audience_ages'),
                            ('profiles.creator_audience_countries'),
                            ('profiles.creator_audience_genders'),
                            ('profiles.creator_network_metrics_history'),
                            ('profiles.creator_refused_sectors')) t (name)
              where pg_catalog.has_table_privilege('influx_intro_owner', t.name, 'SELECT')
                 or pg_catalog.has_any_column_privilege('influx_intro_owner', t.name, 'SELECT'))
     or exists (select 1 from (values ('contact_email'), ('contact_phone'), ('contact_url')) c (name)
                 where pg_catalog.has_column_privilege('influx_intro_owner',
                         'profiles.advertiser_contact_details', c.name, 'SELECT')) then
    raise exception '0427: influx_intro_owner reads a layer the reveal never opens';
  end if;

  -- no member reads the sources directly: nothing to the brand on profiles.creator_% (0217), nothing
  -- to the creator on the brand's contact details
  if exists (select 1
               from pg_catalog.pg_class c
               join pg_catalog.pg_namespace n on n.oid = c.relnamespace
              where n.nspname = 'profiles' and c.relname like 'creator\_%'
                and c.relkind in ('r', 'p', 'v', 'm')
                and pg_catalog.has_any_column_privilege('influx_advertiser', c.oid,
                      'SELECT,INSERT,UPDATE,REFERENCES'))
     or pg_catalog.has_any_column_privilege('influx_creator', 'profiles.advertiser_contact_details',
          'SELECT,INSERT,UPDATE,REFERENCES') then
    raise exception '0427: a member reads the revealed layer directly';
  end if;

  -- no owner left with CREATE; no BYPASSRLS nor SUPERUSER
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'matching', 'CREATE') then
    raise exception '0427: influx_intro_owner kept CREATE on matching';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_intro_owner' and (r.rolbypassrls or r.rolsuper)) then
    raise exception '0427: influx_intro_owner holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
