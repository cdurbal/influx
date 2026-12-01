-- =============================================================================
-- 0336_search_shortlist_summaries_last_added
-- -----------------------------------------------------------------------------
-- RUD, commit 06 (jalons/rud/06.md; rud-fiche.md invariants 2, 6, 10, 12; jalons/rud/modele-archi.md §6
-- E09-Q2; modele-secu.md S-5, §4, RUD-T06.1 to RUD-T06.5; 03 P5, P7; 10 RG48, RG50, RG63). The summary
-- of a brand's list gains the date of its last addition and up to three thumbnails (E09.1-S10, S12):
-- « dernier ajout », never « modifiée » (search.shortlists holds no date of modification, 0316).
--
-- search.shortlist_summaries(caller, shortlist) (0324 §3.6) is recreated at equal signature by its
-- owner, SECURITY INVOKER, executed by its owner only (owner, mode, search_path and EXECUTE kept by
-- CREATE OR REPLACE), its rows and its count unchanged, with two keys beside {id, name, campaignId,
-- count, createdAt}:
--   lastAddedAt  the latest added_at of the COUNTED items, the creators THE engine lists for the
--                caller with the campaign of the list (the rule of count, 0324 l. 417-422); NULL when
--                the list counts none (S-5 (1));
--   visuals      at most 3 {alias, visualId}: of the 3 counted creators added last (added_at desc,
--                then creator: the order of read_shortlist), the first approved visual of each card
--                that holds one, read from THE source of layer A, search.anonymous_card() (S-5 (2));
--                no function added or changed here names profiles.portfolio_items, the list of T9
--                stays equal. The bytes go through the existing door search.read_creator_visual().
-- A creator hidden since its addition (a block, an exclusion, the campaign of the list) is neither
-- shown, counted, dated nor pictured: the summary equals the one of a list it never joined (S-5 (3)).
-- Every door that serves a summary (list_shortlists, read_shortlist, create_shortlist,
-- update_shortlist) serves the two keys, through this one function.
--
-- RIGHTS (03 I-4, signalled; modele-secu.md §4): no GRANT of a table nor of a column, no policy, no
-- role, no EXECUTE added (S-5 (2)); EXECUTE revoked again from public, anon, authenticated,
-- service_role. The owner already reads search.shortlist_items.added_at (0324 §2) and executes
-- search.anonymous_card() (0324 §3.5) and profiles.creator_layer_a() (0319 §2).
--
-- EC-RUD-06 (micro-gaps, the safest choice):
--   EC-RUD-06-1  a counted creator among the 3 added last whose card holds no approved visual adds no
--                thumbnail, and no older creator is read in its place (A §6 as written: the cards of
--                the 3 last additions, 3 cards at most per list).
--   EC-RUD-06-2  update_shortlist() keeps its summary under the lock of the account (EC-L3G-01-3): the
--                3 cards are read there too, THE engine still once per anchor.
--   EC-RUD-06-3  lastAddedAt has the format of createdAt (UTC, milliseconds, Z).
--
-- ROLLBACK (no data written): recreate search.shortlist_summaries(uuid, uuid) as in 0324 §3.6, by its
-- owner (the routes then fail on the two keys of the contract: revert packages/contracts first).
-- =============================================================================

-- 1. The summary, as influx_creator_search_definer (03 P7 rule 5) ------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_creator_search_definer', current_user);
end
$$;
grant create on schema search to influx_creator_search_definer;
set role influx_creator_search_definer;

create or replace function search.shortlist_summaries(
  p_caller        uuid,
  p_shortlist_id  uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with lists as (
    select s.id, s.name, s.campaign_id, s.created_at,
           -- the campaign that anchors the engine: the list's while admitted, otherwise none
           case when search.is_admitted_campaign(p_caller, s.campaign_id) then s.campaign_id end
             as anchor
      from search.shortlists s
     where s.advertiser_account_id = p_caller
       and (p_shortlist_id is null or s.id = p_shortlist_id)
  ),
  anchors as (
    select distinct l.anchor from lists l
  ),
  -- THE engine once per anchor: the hidden creators neither shown nor counted
  visible as (
    select a.anchor, c.creator_account_id
      from anchors a
      cross join lateral search.creator_candidates('advertiser_anonymous', p_caller, '{}'::jsonb,
                                                   a.anchor) c
  ),
  -- the COUNTED items: the one source of count, lastAddedAt and visuals (S-5 (1))
  counted as (
    select i.shortlist_id, i.creator_account_id, i.added_at
      from lists l
      join search.shortlist_items i on i.shortlist_id = l.id
     where exists (select 1 from visible v
                    where v.anchor is not distinct from l.anchor
                      and v.creator_account_id = i.creator_account_id)
  ),
  -- the 3 counted creators of each list added last, in the order of read_shortlist()
  latest as (
    select r.shortlist_id, r.creator_account_id, r.added_at
      from (select c.shortlist_id, c.creator_account_id, c.added_at,
                   pg_catalog.row_number() over (partition by c.shortlist_id
                                                 order by c.added_at desc, c.creator_account_id)
                     as rank
              from counted c) r
     where r.rank <= 3
  ),
  -- their cards, from THE source of layer A (S-5 (2)): the alias and the first approved visual
  covers as (
    select t.shortlist_id, t.creator_account_id, t.added_at,
           t.card ->> 'alias' as alias,
           t.card -> 'visuals' -> 0 ->> 'id' as visual_id
      from (select x.shortlist_id, x.creator_account_id, x.added_at,
                   search.anonymous_card(x.creator_account_id) as card
              from latest x) t
  )
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'id',          l.id::text,
           'name',        l.name,
           'campaignId',  l.campaign_id::text,
           'count',       (select (pg_catalog.count(*))::integer
                             from counted c
                            where c.shortlist_id = l.id),
           'createdAt',   pg_catalog.to_char(pg_catalog.timezone('UTC', l.created_at),
                                             'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
           'lastAddedAt', (select pg_catalog.to_char(pg_catalog.timezone('UTC',
                                                                         pg_catalog.max(c.added_at)),
                                                     'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
                             from counted c
                            where c.shortlist_id = l.id),
           'visuals',     coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                             'alias', v.alias, 'visualId', v.visual_id)
                                           order by v.added_at desc, v.creator_account_id)
                                      from covers v
                                     where v.shortlist_id = l.id
                                       and v.alias is not null
                                       and v.visual_id is not null),
                                   '[]'::jsonb))
         order by l.created_at desc, l.id), '[]'::jsonb)
    from lists l;
$$;

comment on function search.shortlist_summaries(uuid, uuid) is
  'l3f/modele.md §5, §8 (0324, EC-L3F-04-6); rud/modele-archi.md §6 E09-Q2, modele-secu.md S-5 (0336): '
  '[{id, name, campaignId, count, createdAt, lastAddedAt, visuals}] of the lists of p_caller (the one '
  'p_shortlist_id, or all when NULL), newest first then by id; count, lastAddedAt (the latest addition, '
  'NULL when none) and visuals (at most 3 {alias, visualId}: the first approved visual of the cards of '
  'the 3 creators added last, search.anonymous_card) read the same items: those whose creator '
  'search.creator_candidates() lists with the campaign of the list while admitted (a hidden one neither '
  'shown, counted, dated nor pictured). SECURITY INVOKER owned by influx_creator_search_definer, '
  'executed by its owner only.';

revoke all on function search.shortlist_summaries(uuid, uuid)
  from public, anon, authenticated, service_role;

reset role;
revoke create on schema search from influx_creator_search_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_creator_search_definer', current_user);
end
$$;

-- 2. End-state assertions (03 P7; modele-secu.md S-5, RUD-T06.4) ---------------------------------------

do $$
declare
  c_fn       constant regprocedure := 'search.shortlist_summaries(uuid, uuid)'::regprocedure;
  c_owner    constant text := 'influx_creator_search_definer';
  c_dynamic  constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  c_layer_i  constant text :=
    'creator_identities|creator_social_accounts|creator_audience_ages|creator_audience_countries'
    '|creator_audience_genders|creator_network_metrics_history';
  v_proc     pg_catalog.pg_proc%rowtype;
  v_bad      text;
begin
  select * into v_proc from pg_catalog.pg_proc p where p.oid = c_fn;

  -- owner, SECURITY INVOKER, STABLE SQL, empty search_path, executed by its owner only
  if pg_catalog.pg_get_userbyid(v_proc.proowner) <> c_owner
     or v_proc.prosecdef
     or v_proc.provolatile <> 's'
     or v_proc.prolang <> (select l.oid from pg_catalog.pg_language l where l.lanname = 'sql')
     or v_proc.proconfig is distinct from array['search_path=""'] then
    raise exception 'search.shortlist_summaries() must stay a STABLE SQL invoker of %, empty '
                    'search_path', c_owner;
  end if;
  select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
    into v_bad
    from pg_catalog.aclexplode(coalesce(v_proc.proacl,
                                        pg_catalog.acldefault('f', v_proc.proowner))) a
   where a.privilege_type = 'EXECUTE' and a.grantee <> v_proc.proowner;
  if v_bad is not null then
    raise exception 'search.shortlist_summaries() executable beyond its owner: %', v_bad;
  end if;

  -- S-5 (1), (2): THE engine and THE card, never a visual, layer I, Storage nor dynamic SQL by name
  if v_proc.prosrc !~ 'search\.creator_candidates\('
     or v_proc.prosrc !~ 'search\.anonymous_card\('
     or v_proc.prosrc ~* '\mportfolio_items\M|creator_layer_a'
     or v_proc.prosrc ~* ('\m(' || c_layer_i || ')\M')
     or v_proc.prosrc ~* '\m"?storage"?\s*\.'
     or v_proc.prosrc ~* c_dynamic
     or v_proc.prosrc ~* '\m(leads|matching|messaging|campaigns|audit)\s*\.|outbox|notification' then
    raise exception 'search.shortlist_summaries() must read the engine and the card alone (S-5)';
  end if;

  -- T9 (S-5 (2)): of the owner's functions, the door of a visual alone names profiles.portfolio_items
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_catalog.pg_proc p
   where p.proowner = c_owner::regrole
     and p.prosrc ~* '\m"?profiles"?\s*\.\s*"?portfolio_items\M'
     and p.oid <> 'search.read_creator_visual(text, uuid)'::regprocedure;
  if v_bad is not null then
    raise exception 'a function of % names profiles.portfolio_items beyond the door of a visual: %',
      c_owner, v_bad;
  end if;

  -- no column GRANT added (S-5 (2)): the owner reads the nine columns of the card and of the relay
  select string_agg(a.attname, ',' order by a.attname) into v_bad
    from pg_catalog.pg_attribute a
   where a.attrelid = 'profiles.portfolio_items'::regclass
     and a.attnum > 0
     and not a.attisdropped
     and pg_catalog.has_column_privilege(c_owner, a.attrelid, a.attnum, 'SELECT');
  if v_bad is distinct from
       'account_id,caption,created_at,display_order,height,id,object_key,state,width' then
    raise exception '% reads other columns of profiles.portfolio_items: %', c_owner, v_bad;
  end if;

  -- the owner keeps no CREATE nor member (03 P7)
  if pg_catalog.has_schema_privilege(c_owner, 'search', 'CREATE')
     or exists (select 1 from pg_catalog.pg_auth_members m
                 where m.roleid = c_owner::regrole
                   and (m.inherit_option or m.set_option)) then
    raise exception '% left with a member or CREATE (03 P7)', c_owner;
  end if;
  if (select r.rolcanlogin from pg_catalog.pg_roles r where r.rolname = c_owner) then
    raise exception '% must be NOLOGIN (03 P7)', c_owner;
  end if;
end
$$;
