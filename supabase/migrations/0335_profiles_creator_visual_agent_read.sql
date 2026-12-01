-- =============================================================================
-- 0335_profiles_creator_visual_agent_read
-- -----------------------------------------------------------------------------
-- RUD, commit 03 (jalons/rud/03.md; rud-fiche.md invariants 4, 5, 12; jalons/rud/modele-archi.md §3
-- RU-42, E06-Q13; modele-secu.md S-1, §4, RUD-T03.3 to RUD-T03.6; 03 P7; 15 RG40). The vignettes of the
-- creator record leave at the agent's gesture, one visual per call, journaled: never in the record
-- opened (D82 (7), the deviation granted by the founder, 22-refonte-ux-ui/06b l. 163).
--
-- 1. The register code profiles.visual_read (subject `account`, `sensitive`, `exported`): one line per
--    visual read, payload {context, item_id}, never the key nor the caption (D60). Its subject is the
--    account, so the line reads in the history of the record (backoffice.read_subject_history, 0132).
-- 2. profiles.read_creator_visual_for_agent(p_account_id, p_item_id, p_context) → (object_key,
--    byte_size, width, height), S-1:
--    - the caller by profiles.require_review_agent(false) (an active agent or admin in aal2, 42501);
--    - p_context in ('account_record', 'identified_search'), else 22023;
--    - an `approved` visual OF p_account_id, an account that is not the caller's (the policy of 0244
--      on influx_moderation_definer keeps the caller's own rows out, a second line), and for
--      `identified_search` a storefront `published` (the rule of `coverVisual`, RUD-04); else 42501,
--      one answer for every case, no line written;
--    - one line profiles.visual_read on the account p_account_id, in the transaction that hands the
--      key to apps/api for the relay of Storage.
--    VOLATILE SECURITY DEFINER owned by influx_moderation_definer (NOLOGIN, no member at the end),
--    search_path = ''. Its owner already reads (id, account_id, object_key, state, byte_size, width,
--    height) of profiles.portfolio_items and (account_id, status) of profiles.creator_public_profiles
--    (0244 §2.1, §2.6): NO GRANT of a table or a column (S-1 (2)).
--
-- RIGHTS (03 I-4, signalled; modele-secu.md §4): one audit code (audit.event_types); one SECURITY
-- DEFINER function, EXECUTE for influx_agent and influx_admin, revoked from public, anon,
-- authenticated, service_role. No table, column nor policy changed.
--
-- ROLLBACK (no personal data written by this file): drop function
-- profiles.read_creator_visual_for_agent(uuid, uuid, text); the code profiles.visual_read stays
-- referenced by the lines it journaled (is_active = false, never deleted).
-- =============================================================================

-- 1. The register code (04 §4.3; 0302: export_class named) ------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  -- RU-42, S-1: an agent reads the bytes of an approved visual of a creator account (codes only)
  ('profiles.visual_read', 'profiles', 'account', 'sensitive', 'exported')
on conflict (code) do nothing;

-- 2. The door of the visual, as influx_moderation_definer (03 P7 rule 5) -----------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_moderation_definer', current_user);
end
$$;
grant create on schema profiles to influx_moderation_definer;
set role influx_moderation_definer;

create or replace function profiles.read_creator_visual_for_agent(
  p_account_id  uuid,
  p_item_id     uuid,
  p_context     text)
returns table (
  object_key  text,
  byte_size   integer,
  width       integer,
  height      integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller  uuid := profiles.require_review_agent(false);
  v_item    record;
begin
  if p_context is null or p_context not in ('account_record', 'identified_search') then
    raise exception 'unknown context' using errcode = 'invalid_parameter_value';
  end if;

  select i.object_key, i.byte_size, i.width, i.height
    into v_item
    from profiles.portfolio_items i
   where i.id = p_item_id
     and i.account_id = p_account_id
     and i.state = 'approved'
     and p_account_id is distinct from v_caller
     and (p_context = 'account_record'
          or exists (select 1
                       from profiles.creator_public_profiles p
                      where p.account_id = p_account_id
                        and p.status = 'published'));
  if not found then
    -- one answer for unknown, not approved, another account, the caller's own, unpublished
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- one nominative line per visual, on the account, in the transaction that hands the key over
  perform audit.append('profiles.visual_read', 'account', p_account_id,
                       pg_catalog.jsonb_build_object('context', p_context,
                                                     'item_id', p_item_id));
  return query select v_item.object_key, v_item.byte_size, v_item.width, v_item.height;
end
$$;

comment on function profiles.read_creator_visual_for_agent(uuid, uuid, text) is
  'RUD-03, RU-42, S-1 (0335): an active agent or admin in aal2 asks for the bytes of ONE approved '
  'visual of the creator account p_account_id, which is not his own; p_context account_record (any '
  'approved visual) or identified_search (a published storefront only), 22023 otherwise. Writes '
  'profiles.visual_read {context, item_id} on the account and returns (object_key, byte_size, width, '
  'height) for apps/api to relay the bytes (never an URL, never the key in a line). 42501, one answer, '
  'no line, for a visual unknown, not approved, of another account, of the caller''s own, or an '
  'unpublished storefront under identified_search. SECURITY DEFINER owned by '
  'influx_moderation_definer; EXECUTE for influx_agent and influx_admin.';

revoke all on function profiles.read_creator_visual_for_agent(uuid, uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function profiles.read_creator_visual_for_agent(uuid, uuid, text)
  to influx_agent, influx_admin;

reset role;
revoke create on schema profiles from influx_moderation_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_moderation_definer', current_user);
end
$$;

-- 3. End-state assertions (03 P7; modele-secu.md S-1, RUD-T03.3) --------------------------------------

do $$
declare
  c_fn constant regprocedure :=
    'profiles.read_creator_visual_for_agent(uuid, uuid, text)'::regprocedure;
  c_dynamic constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_bad  text;
begin
  -- owner, mode, volatility, empty search_path, static SQL, its gate
  if (select pg_catalog.pg_get_userbyid(p.proowner) from pg_catalog.pg_proc p where p.oid = c_fn)
       <> 'influx_moderation_definer'
     or not (select p.prosecdef from pg_catalog.pg_proc p where p.oid = c_fn)
     or (select p.provolatile::text from pg_catalog.pg_proc p where p.oid = c_fn) <> 'v'
     or (select p.proconfig from pg_catalog.pg_proc p where p.oid = c_fn)
          is distinct from array['search_path=""']
     or (select p.prosrc ~* c_dynamic from pg_catalog.pg_proc p where p.oid = c_fn)
     or (select p.prosrc not like '%profiles.require_review_agent(false)%'
           from pg_catalog.pg_proc p where p.oid = c_fn) then
    raise exception 'profiles.read_creator_visual_for_agent() must be SECURITY DEFINER, VOLATILE, '
                    'owned by influx_moderation_definer, empty search_path, static, gated';
  end if;

  -- EXECUTE for influx_agent and influx_admin alone
  select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
    into v_bad
    from pg_catalog.pg_proc p,
         pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
   where p.oid = c_fn
     and a.privilege_type = 'EXECUTE'
     and a.grantee <> p.proowner
     and (a.grantee = 0 or a.grantee::regrole::text not in ('influx_agent', 'influx_admin'));
  if v_bad is not null then
    raise exception 'profiles.read_creator_visual_for_agent() executable by: %', v_bad;
  end if;
  select string_agg(r, ', ') into v_bad
    from unnest(array['influx_advertiser', 'influx_creator', 'influx_app', 'influx_worker']) r
   where pg_catalog.has_function_privilege(r, c_fn, 'EXECUTE');
  if v_bad is not null then
    raise exception 'profiles.read_creator_visual_for_agent() reachable by: %', v_bad;
  end if;

  -- the code, on the account, sensitive, with its export class
  if not exists (select 1 from audit.event_types
                  where code = 'profiles.visual_read' and subject_type = 'account'
                    and severity = 'sensitive' and export_class = 'exported') then
    raise exception 'the code profiles.visual_read is not loaded as expected';
  end if;

  -- the owner keeps no CREATE nor member (03 P7)
  if pg_catalog.has_schema_privilege('influx_moderation_definer', 'profiles', 'CREATE')
     or exists (select 1 from pg_catalog.pg_auth_members m
                 where m.roleid = 'influx_moderation_definer'::regrole
                   and (m.inherit_option or m.set_option)) then
    raise exception 'influx_moderation_definer left with a member or CREATE (03 P7)';
  end if;
  if (select r.rolcanlogin from pg_catalog.pg_roles r
       where r.rolname = 'influx_moderation_definer') then
    raise exception 'influx_moderation_definer must be NOLOGIN (03 P7)';
  end if;
end
$$;
