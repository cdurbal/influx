-- =============================================================================
-- 0442_messaging_message_brand_context.sql
-- L4H line 05 (jalons/l4h/05.md; l4h/modele.md §1, §2; 12 RG47; 18 §6.4 N2 and N3).
--
-- The brand of a conversation, read in the base for the contact detector (the website domain of
-- its profile and its legal name), never supplied by the client: one read door for the two send
-- routes. The detector exempts the brand's own domain and a handle equal to its name (RG47, N2,
-- N3); a creator, who may read neither, needs the door as much as an agent.
-- 1. SELECT (website_domain) on profiles.advertiser_profiles for influx_intro_owner; its rows stay
--    those of the policies of 0418 (the brand's own), 0419 (a brand the creator has an
--    introduction with) and 0421 (an agent's), its legal_name was granted by 0419.
-- 2. messaging.message_brand_context(uuid): the website domain and the legal name of the
--    advertiser of the introduction of a conversation of kind introduction. A member: only a
--    conversation where it is a party; an agent or an administrator (aal2, active): any. An
--    unreadable conversation, or an erased brand, is no row (nothing is revealed of a thread; the
--    send door that follows refuses it as it always did). Nothing written, nothing journaled: it
--    serves a domain and a name the member already reads or the brand published.
-- 3. End-state assertions (T16).
--
-- ROLLBACK: drop function messaging.message_brand_context(uuid); revoke select (website_domain)
-- on profiles.advertiser_profiles from influx_intro_owner.
-- =============================================================================

-- 1. The column ---------------------------------------------------------------------------------------

grant select (website_domain) on profiles.advertiser_profiles to influx_intro_owner;

-- 2. The door -----------------------------------------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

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
    return query
      select ap.website_domain, ap.legal_name
        from messaging.conversations c
        join messaging.conversation_participants p
          on p.conversation_id = c.id
         and p.account_id = influx.current_account_id()
         and p.participant_role = v_side
        join matching.introductions i on i.id = c.introduction_id
        join profiles.advertiser_profiles ap on ap.account_id = i.advertiser_account_id
       where c.id = p_conversation_id
         and c.kind = 'introduction';
    return;
  end if;
  perform messaging.require_internal_session();
  return query
    select ap.website_domain, ap.legal_name
      from messaging.conversations c
      join matching.introductions i on i.id = c.introduction_id
      join profiles.advertiser_profiles ap on ap.account_id = i.advertiser_account_id
     where c.id = p_conversation_id
       and c.kind = 'introduction';
end
$$;

comment on function messaging.message_brand_context(uuid) is
  '0442 (l4h/modele.md §1, §2; 12 RG47; 18 §6.4 N2, N3): the website domain and the legal name of '
  'the advertiser of the introduction of a conversation, for the contact detector of the send '
  'routes. A member party of the conversation, or an internal session in aal2 (42501 forbidden '
  'otherwise); no row for a conversation the session cannot see or an erased brand. Nothing '
  'written. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_advertiser, influx_creator, influx_agent and influx_admin alone.';

revoke all on function messaging.message_brand_context(uuid)
  from public, anon, authenticated, service_role;
grant execute on function messaging.message_brand_context(uuid)
  to influx_advertiser, influx_creator, influx_agent, influx_admin;

reset role;
revoke create on schema messaging from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 3. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  v_fn  record;
begin
  select p.prosecdef as definer, pg_catalog.pg_get_userbyid(p.proowner) as owner,
         p.proconfig as config, p.prosrc as source,
         coalesce((select pg_catalog.string_agg(coalesce(r.rolname, 'PUBLIC'), ','
                                                order by r.rolname)
                     from pg_catalog.aclexplode(coalesce(p.proacl,
                                                         pg_catalog.acldefault('f', p.proowner))) a
                     left join pg_catalog.pg_roles r on r.oid = a.grantee
                    where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '') as grantees
    into v_fn
    from pg_catalog.pg_proc p
   where p.oid = 'messaging.message_brand_context(uuid)'::regprocedure;
  if not v_fn.definer or v_fn.owner <> 'influx_intro_owner'
     or v_fn.config is distinct from array['search_path=""']
     or v_fn.source ~* '\mexecute\M|query_to_xml|query_to_json|dblink'
     or v_fn.grantees is distinct from 'influx_admin,influx_advertiser,influx_agent,influx_creator'
  then
    raise exception 'T16 0442: messaging.message_brand_context is not the door of modele §2 (%, %)',
      v_fn.owner, v_fn.grantees;
  end if;
  -- only the two columns the detector needs: no execution role reads the profile's website itself
  if pg_catalog.has_column_privilege('influx_creator', 'profiles.advertiser_profiles',
                                     'website_domain', 'SELECT') then
    raise exception 'T16 0442: a creator reads the website of a brand directly';
  end if;
end
$$;
