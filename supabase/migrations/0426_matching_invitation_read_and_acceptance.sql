-- =============================================================================
-- 0426_matching_invitation_read_and_acceptance
-- -----------------------------------------------------------------------------
-- Lot 4 / L4D, line 01 (jalons/l4d/01.md; jalons/l4d/modele.md §1, §2, §4, which PREVAILS for every
-- name; line F decided b: the initiator's text, quoted and attributed; 13 RG61, RG68, RG69, RG70,
-- RG73; 17 §7.2; D45, D46, D78, D128). The invitation screen of an approved introduction and the one
-- door of an acceptance. Signalled I-4 (03): two new definers, grants by column, three policies.
--
-- 1. What influx_intro_owner reads for the invitation: the motif of a proposal (origin_reason), the
--    public line of a creator (headline), the sector and size of a brand, the first name of the owner
--    agent of the session's introductions, the session's own invitation lines (their instant), the
--    key introduction_acceptance_days (created by L4D line 03, modele §4).
-- 2. matching.read_invitation(uuid) (modele §1): for a party of an introduction approved and not
--    revealed whose own acceptance is not valid under the CGU version in force of its language (the
--    invited party; the initiator who re-accepts, RG68). One row: the reference, the owner agent's
--    first name, the campaign's title, deliverables and period from its current published snapshot
--    (never an amount, D78), the other party per RG61 (the brand reads the creator's alias and public
--    line; the creator reads the brand's legal name, sector and size), the initiator's text quoted
--    and attributed (the pitch of its submission, or the origin_reason of a proposal), the deadline
--    (modele §4) and the CGU version in force of its language. Never an account id of the other party
--    nor any contact field, not even NULL. Every refusal: 42501 introduction_forbidden.
-- 3. matching.accept_introduction(uuid, boolean, uuid) (modele §2): the same party gate (42501
--    introduction_forbidden first, no oracle), then the box ticked (22023 acceptance_not_confirmed,
--    RG70) and the CGU version the screen showed still in force (55000 stale_terms, RG68), judged
--    BEFORE any write; then matching.record_introduction_acceptance(uuid) of 0408, called unchanged.
--    A refusal writes nothing.
-- 4. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): influx_advertiser and influx_creator gain EXECUTE on
-- matching.read_invitation(uuid) and matching.accept_introduction(uuid, boolean, uuid).
-- influx_intro_owner: SELECT (origin_reason) on matching.introductions; SELECT (headline) on
-- profiles.creator_public_profiles; SELECT (primary_sector_code, company_size_band) on
-- profiles.advertiser_profiles; SELECT (first_name) on identity.agent_profiles (the owner agents of the
-- session's introductions); SELECT (introduction_id, recipient_account_id, email_kind, created_at) on
-- matching.introduction_emails (the session's own invitation lines); the key
-- introduction_acceptance_days. The direct EXECUTE of record_introduction_acceptance stays (modele §2:
-- its revocation is left to the review). Nothing on billing.commission_rates; no amount (D78).
--
-- EC-L4D-01 (micro-gaps, the safest choice):
--   EC-L4D-01-1  until L4D line 03 writes introduction_acceptance_days, the deadline counts the seven
--                days of 13 RG69 n° 8; a value that is not a number counts seven as well.
--   EC-L4D-01-2  a party whose acceptance is already valid is refused the invitation (42501): RG73,
--                its screen is the waiting one of read_own_introductions(), which names nobody.
--                accept_introduction() still lets it through, record_introduction_acceptance()
--                writing nothing then (a second click is not an error).
--   EC-L4D-01-3  a revealed introduction is "another state": both doors refuse it 42501.
--   EC-L4D-01-4  the row adds introduction_id, origin and side (the screen's banner, RG66) and flat
--                columns of the other party, each NULL on the other side (the model of 0419's cards);
--                deliverables keep the snapshot's three keys alone (networkCode, formatCode, quantity).
--   EC-L4D-01-5  no CGU version in force in the caller's language: the row is served with its three
--                CGU columns NULL; accept_introduction() answers 55000 stale_terms.
--   EC-L4D-01-6  several submissions of the initiator on the introduction: the latest is quoted.
--
-- ROLLBACK: drop function matching.accept_introduction(uuid, boolean, uuid),
-- matching.read_invitation(uuid); drop the policies agent_profiles_intro_owner_owner_select,
-- introduction_emails_intro_owner_invitation_select, operational_settings_intro_owner_acceptance_select;
-- revoke the column grants of 1.
-- =============================================================================

-- 1. What influx_intro_owner reads for the invitation (modele §1, §4) --------------------------------

-- 1.1 the motif of a proposal, written by the agent at its creation (0401: present iff influx_proposal)
grant select (origin_reason) on matching.introductions to influx_intro_owner;

-- 1.2 the other party per RG61: the creator's public line (its alias is granted since 0401, its row
-- by creator_public_profiles_intro_owner_party_select of 0419); the brand's sector and size (its row by
-- advertiser_profiles_intro_owner_party_select of 0419)
grant select (headline) on profiles.creator_public_profiles to influx_intro_owner;
grant select (primary_sector_code, company_size_band)
   on profiles.advertiser_profiles to influx_intro_owner;

-- 1.3 the first name of the owner agent of an introduction of the session's account (RG69 n° 2), and
-- of no other agent
grant select (first_name) on identity.agent_profiles to influx_intro_owner;

drop policy if exists agent_profiles_intro_owner_owner_select on identity.agent_profiles;
create policy agent_profiles_intro_owner_owner_select on identity.agent_profiles
  for select to influx_intro_owner
  using (exists (select 1 from matching.introductions i
                  where i.owner_agent_id = agent_profiles.account_id
                    and (select influx.current_account_id())
                        in (i.advertiser_account_id, i.creator_account_id)));

-- 1.4 the instant of the session's own invitation lines: a party's start (modele §4)
grant select (introduction_id, recipient_account_id, email_kind, created_at)
   on matching.introduction_emails to influx_intro_owner;

drop policy if exists introduction_emails_intro_owner_invitation_select on matching.introduction_emails;
create policy introduction_emails_intro_owner_invitation_select on matching.introduction_emails
  for select to influx_intro_owner
  using (email_kind = 'invitation'
         and recipient_account_id = (select influx.current_account_id()));

-- 1.5 the delay of an acceptance (modele §4), its key written by L4D line 03
drop policy if exists operational_settings_intro_owner_acceptance_select
  on backoffice.operational_settings;
create policy operational_settings_intro_owner_acceptance_select on backoffice.operational_settings
  for select to influx_intro_owner
  using (key = 'introduction_acceptance_days');

-- 2, 3. The functions, created as their owner -------------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

-- 2. The invitation (modele §1; 13 RG61, RG68, RG69, RG73; 17 §7.2) ---------------------------------
create or replace function matching.read_invitation(p_introduction_id uuid)
returns table (
  introduction_id        uuid,
  reference              text,
  origin                 matching.introduction_origin,
  side                   matching.party_side,
  owner_first_name       text,
  campaign_title         text,
  campaign_deliverables  jsonb,
  campaign_starts_on     date,
  campaign_ends_on       date,
  creator_alias          text,
  creator_headline       text,
  brand_name             text,
  brand_sector_code      text,
  brand_size_band        text,
  reason_text            text,
  reason_author          text,
  expires_at             timestamptz,
  terms_version_id       uuid,
  terms_version_label    text,
  terms_effective_from   timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_account       uuid := influx.current_account_id();
  v_role          identity.account_role := influx.current_account_role();
  v_side          matching.party_side;
  v_intro         record;
  v_language      char(2);
  v_terms_id      uuid;
  v_terms_label   text;
  v_terms_from    timestamptz;
  v_owner         text;
  v_payload       jsonb;
  v_deliverables  jsonb;
  v_alias         text;
  v_headline      text;
  v_brand         text;
  v_sector        text;
  v_size          text;
  v_reason        text;
  v_author        text;
  v_start         timestamptz;
  v_days          numeric;
begin
  -- a member session holding its role (03 C(18)); one answer for everything refused
  if v_account is null or v_role is null or v_role not in ('advertiser', 'creator')
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;
  v_side := v_role::text::matching.party_side;

  -- a party, on its side, of an introduction approved and not revealed (unknown, foreign, pending,
  -- refused, withdrawn, expired, declined or revealed: the same refusal)
  select i.id, i.reference, i.origin, i.origin_reason, i.campaign_id, i.owner_agent_id,
         i.decided_at, i.advertiser_account_id, i.creator_account_id,
         case when v_side = 'advertiser' then i.advertiser_accepted_at
              else i.creator_accepted_at end as own_accepted_at,
         case when v_side = 'advertiser' then i.advertiser_terms_version_id
              else i.creator_terms_version_id end as own_terms
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     and i.status = 'approved'
     and i.identity_revealed_at is null
     and ((v_side = 'advertiser' and i.advertiser_account_id = v_account)
          or (v_side = 'creator' and i.creator_account_id = v_account));
  if not found then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  -- RG68: the CGU version in force of the caller's language (English fallback, as 0408)
  select a.preferred_language into v_language
    from identity.accounts a
   where a.id = v_account;
  select t.id, t.version_label, t.effective_from
    into v_terms_id, v_terms_label, v_terms_from
    from identity.terms_in_force('terms_of_service', coalesce(v_language::text, 'en')) t;

  -- RG73: a party whose acceptance is valid waits, and its screen names nobody (EC-L4D-01-2)
  if v_intro.own_accepted_at is not null and v_intro.own_terms = v_terms_id then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  -- RG69 n° 2: the owner agent's first name, nothing else of the agent
  select p.first_name into v_owner
    from identity.agent_profiles p
   where p.account_id = v_intro.owner_agent_id;

  -- RG69 n° 3: the current published snapshot of its campaign, the creator view of 0341 (no amount,
  -- no currency, no band: D78); nothing once the campaign is erased
  select s.payload into v_payload
    from campaigns.campaigns c
    join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
   where c.id = v_intro.campaign_id
     and c.erased_at is null;
  -- the three keys of a deliverable alone, in the snapshot's order (EC-L4D-01-4)
  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'networkCode', d.item ->> 'networkCode',
           'formatCode',  d.item ->> 'formatCode',
           'quantity',    d.item -> 'quantity') order by d.n)
    into v_deliverables
    from pg_catalog.jsonb_array_elements(
           case when pg_catalog.jsonb_typeof(v_payload -> 'deliverables') = 'array'
                then v_payload -> 'deliverables' else '[]'::jsonb end)
         with ordinality as d (item, n);

  -- RG61, RG69 n° 4: the other party in its state of visibility, NULL once its account is erased
  if v_side = 'advertiser' then
    -- the brand reads the anonymised creator: its alias and public line
    select cp.alias, cp.headline into v_alias, v_headline
      from identity.accounts a
      join profiles.creator_public_profiles cp on cp.account_id = a.id
     where a.id = v_intro.creator_account_id
       and a.status <> 'deleted';
  else
    -- the creator reads the identified brand, without any contact detail (D40)
    select ap.legal_name, ap.primary_sector_code, ap.company_size_band
      into v_brand, v_sector, v_size
      from identity.accounts a
      join profiles.advertiser_profiles ap on ap.account_id = a.id
     where a.id = v_intro.advertiser_account_id
       and a.status <> 'deleted';
  end if;

  -- RG69 n° 5, 17 §7.2, line F (b): the initiator's text, quoted as written and attributed
  if v_intro.origin = 'influx_proposal' then
    v_reason := v_intro.origin_reason;
    v_author := 'influx';
  else
    v_author := case when v_intro.origin = 'brand_contact_request' then 'advertiser'
                     else 'creator' end;
    -- the initiator's own submission of the introduction's kind, the latest (EC-L4D-01-6)
    select s.pitch into v_reason
      from matching.interest_submissions s
     where s.introduction_id = v_intro.id
       and s.kind::text = v_intro.origin::text
       and s.submitted_by_account_id =
             case when v_intro.origin = 'brand_contact_request' then v_intro.advertiser_account_id
                  else v_intro.creator_account_id end
     order by s.created_at desc, s.id desc
     limit 1;
  end if;

  -- modele §4, RG69 n° 8: the start is the caller's invitation line, failing it the decision; the
  -- delay is the key, seven days failing it (EC-L4D-01-1)
  select pg_catalog.min(e.created_at) into v_start
    from matching.introduction_emails e
   where e.introduction_id = v_intro.id
     and e.recipient_account_id = v_account
     and e.email_kind = 'invitation';
  v_start := coalesce(v_start, v_intro.decided_at);
  select case when pg_catalog.jsonb_typeof(o.value) = 'number' then (o.value)::numeric end
    into v_days
    from backoffice.operational_settings o
   where o.key = 'introduction_acceptance_days';
  v_days := coalesce(v_days, 7);

  return query
  select v_intro.id,
         v_intro.reference,
         v_intro.origin,
         v_side,
         v_owner,
         v_payload ->> 'title',
         coalesce(v_deliverables, '[]'::jsonb),
         (v_payload ->> 'startsOn')::date,
         (v_payload ->> 'endsOn')::date,
         v_alias,
         v_headline,
         v_brand,
         v_sector,
         v_size,
         v_reason,
         v_author,
         v_start + pg_catalog.make_interval(days => v_days::integer),
         v_terms_id,
         v_terms_label,
         v_terms_from;
end
$$;

comment on function matching.read_invitation(uuid) is
  '0426 (l4d/modele.md §1, §4; 13 RG61, RG68, RG69, RG73; 17 §7.2; line F b): the invitation of an '
  'introduction approved and not revealed, for its party whose acceptance is not valid under the CGU '
  'version in force of its language (the invited party, the initiator who re-accepts). One row: '
  'reference, origin, side, the owner agent''s first name, the campaign''s title, deliverables and '
  'period (current snapshot; no amount, D78), the other party per RG61 (brand: creator_alias, '
  'creator_headline; creator: brand_name, brand_sector_code, brand_size_band; NULL on the other side '
  'and once erased), the initiator''s text and its author (advertiser, creator or influx), expires_at '
  '(the caller''s invitation line or decided_at, plus introduction_acceptance_days, seven failing it) '
  'and the CGU version in force. Never an account id of the other party nor a contact field. 42501 '
  'introduction_forbidden for no member session, unknown, foreign, another state or a valid '
  'acceptance. Writes nothing. SECURITY DEFINER owned by influx_intro_owner, empty search_path; '
  'EXECUTE for influx_advertiser and influx_creator only.';

revoke all on function matching.read_invitation(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.read_invitation(uuid) to influx_advertiser, influx_creator;

-- 3. The acceptance (modele §2; 13 RG68, RG70): checked by the server, then 0408 unchanged ---------
create or replace function matching.accept_introduction(
  p_introduction_id   uuid,
  p_confirmed         boolean,
  p_terms_version_id  uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account   uuid := influx.current_account_id();
  v_role      identity.account_role := influx.current_account_role();
  v_side      matching.party_side;
  v_language  char(2);
  v_terms     uuid;
begin
  -- a member session holding its role (03 C(18)); one answer for everything refused
  if v_account is null or v_role is null or v_role not in ('advertiser', 'creator')
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;
  v_side := v_role::text::matching.party_side;

  -- the party gate FIRST: a third party learns nothing of the box nor of the CGU (no oracle);
  -- a revealed introduction is another state (EC-L4D-01-3)
  perform 1
     from matching.introductions i
    where i.id = p_introduction_id
      and i.status = 'approved'
      and i.identity_revealed_at is null
      and ((v_side = 'advertiser' and i.advertiser_account_id = v_account)
           or (v_side = 'creator' and i.creator_account_id = v_account));
  if not found then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  -- RG70: the box is never ticked by default, and the server checks it again
  if p_confirmed is not true then
    raise exception 'acceptance_not_confirmed'
      using errcode = 'invalid_parameter_value', detail = 'acceptance_not_confirmed';
  end if;

  -- RG68: the version the screen showed is the one in force of the caller's language
  select a.preferred_language into v_language
    from identity.accounts a
   where a.id = v_account;
  select t.id into v_terms
    from identity.terms_in_force('terms_of_service', coalesce(v_language::text, 'en')) t;
  if v_terms is null or p_terms_version_id is distinct from v_terms then
    raise exception 'stale_terms'
      using errcode = 'object_not_in_prerequisite_state', detail = 'stale_terms';
  end if;

  -- 0408 unchanged: its locks, its checks, its writes, its register and its answer
  return matching.record_introduction_acceptance(p_introduction_id);
end
$$;

comment on function matching.accept_introduction(uuid, boolean, uuid) is
  '0426 (l4d/modele.md §2; 13 RG68, RG70; L4AS-4): the one door of a member''s acceptance. 42501 '
  'introduction_forbidden for no member session, unknown, foreign or another state than approved and '
  'not revealed, judged first; then 22023 acceptance_not_confirmed unless p_confirmed is true; then '
  '55000 stale_terms unless p_terms_version_id is the CGU version in force of the caller''s language. '
  'A refusal writes nothing. Then matching.record_introduction_acceptance(p_introduction_id) of 0408, '
  'called unchanged, and its answer. SECURITY DEFINER owned by influx_intro_owner, empty search_path; '
  'EXECUTE for influx_advertiser and influx_creator only.';

revoke all on function matching.accept_introduction(uuid, boolean, uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.accept_introduction(uuid, boolean, uuid)
  to influx_advertiser, influx_creator;

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 4. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  v_fn         record;
  c_dynamic    constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_forbidden  constant text := 'account_id|email|phone|contact|amount|currency|budget|rate';
begin
  -- owners, definers, empty search_path, no dynamic SQL, exact EXECUTE grantees
  for v_fn in
    select * from (values
      ('matching.read_invitation(uuid)'),
      ('matching.accept_introduction(uuid, boolean, uuid)')) f (signature)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
            and p.prosecdef
            and p.proconfig = array['search_path=""']
            and p.prosrc !~* c_dynamic
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = 'influx_advertiser,influx_creator') then
      raise exception '0426: % is not the static definer of influx_intro_owner executed by members alone',
        v_fn.signature;
    end if;
  end loop;

  -- the invitation's columns never name an account id, a contact field nor an amount
  if exists (select 1
               from pg_catalog.pg_proc p,
                    rows from (pg_catalog.unnest(p.proargnames),
                               pg_catalog.unnest(p.proargmodes)) as a (name, mode)
              where p.oid = 'matching.read_invitation(uuid)'::regprocedure
                and a.mode = 't'
                and a.name ~* c_forbidden) then
    raise exception '0426: matching.read_invitation serves an account id, a contact field or an amount';
  end if;

  -- 0408 is called, never rewritten: the acceptance door holds its call
  if position('matching.record_introduction_acceptance(p_introduction_id)'
              in pg_catalog.pg_get_functiondef(
                   'matching.accept_introduction(uuid, boolean, uuid)'::regprocedure)) = 0 then
    raise exception '0426: matching.accept_introduction does not call record_introduction_acceptance';
  end if;

  -- no member reads the new columns directly; no owner left with CREATE; no BYPASSRLS nor SUPERUSER
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_advertiser', 'influx_creator', 'anon', 'authenticated')
                and (pg_catalog.has_column_privilege(ro.oid, 'matching.introductions',
                       'origin_reason', 'SELECT')
                     or pg_catalog.has_column_privilege(ro.oid, 'identity.agent_profiles',
                          'first_name', 'SELECT')
                     or pg_catalog.has_table_privilege(ro.oid, 'matching.introduction_emails',
                          'SELECT'))) then
    raise exception '0426: a member reads the invitation''s sources directly';
  end if;
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'matching', 'CREATE') then
    raise exception '0426: influx_intro_owner kept CREATE on matching';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_intro_owner' and (r.rolbypassrls or r.rolsuper)) then
    raise exception '0426: influx_intro_owner holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
