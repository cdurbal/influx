-- =============================================================================
-- 0337_search_brand_page_and_agent_layer_a
-- -----------------------------------------------------------------------------
-- RUD, commit 07 (jalons/rud/07.md; rud-fiche.md invariants 4, 6, 7, 10, 12; jalons/rud/modele-archi.md
-- §7 E05b-Q2, E06-Q05; modele-secu.md S-3, S-6, §3 RU-24, §4, RUD-T07.1 to RUD-T07.7; 03 C(48), P7;
-- 06 RG4, RG73). The brand page a creator opens under a campaign he sees (E05b), and layer A of a
-- creator read by an agent for the preview of a record (E06-Q05). Signalled I-4 (03): a SECURITY DEFINER
-- door, a CHECK of the journal recreated, one EXECUTE widened.
--
-- 1. search.creator_campaign_reads (0314 §4): the constraints creator_campaign_reads_kind and
--    creator_campaign_reads_coherent recreated with the kind `brand_page`: a read of the brand page names
--    the campaign it is anchored on (never NULL), never a sort nor a page, and its outcome is served,
--    refused or rate_limited, as a read of a record. The rows written so far satisfy both.
-- 2. search.read_open_campaigns_of_brand(p_campaign_id) → jsonb, SECURITY DEFINER owned by
--    influx_campaign_feed_definer (NOLOGIN, no member at the end), empty search_path, EXECUTE for
--    influx_creator ONLY (S-3, C(48)), the pattern of search.read_open_campaign() (0315 §2.3):
--    - the caller by search.require_campaign_reader() (42501, nothing journaled), a NULL campaign 22023;
--    - the bucket of the account first (search.campaign_read_retry_after, 0327: 1 s at most for its
--      lock, 55P03): {outcome: rate_limited, retryAfterSeconds}, its line once per window (L3DS-1);
--    - the anchor at the EXACT predicate of read_open_campaign() (S-3 (2)): a campaign of
--      search.visible_campaigns(caller), open (not applications_closed), search.brand_public_row() not
--      NULL; any other, known or not: {outcome: refused}, one body, its line written with the id asked;
--    - served: {outcome: served, items, more}, the campaigns of search.visible_campaigns(caller) of the
--      SAME brand, open, the anchor included, applications_close_on ascending then id, 10 at most, `more`
--      when an 11th exists; each {id, publishedOn (UTC day of first_published_at), campaign: {title,
--      applicationsCloseOn}} read from its current snapshot (what the record serves). Never
--      advertiser_account_id, an identifier of the brand, its website nor a contact (S-3 (4)).
--    Every outcome but the caller's refusal and 22023 writes its line `brand_page` and is RETURNED:
--    apps/api answers a refusal after the COMMIT, the 404 of the record (S-3 (1), T14). Each line is
--    counted in the bucket of the account, as a read of a record (RU-24: no directory).
-- 3. E-5 read again (modele-archi.md §7): privacy.export_document() (0325) exports every line of the
--    creator with its kind, no filter on the kind, and privacy.execute_request() deletes every line of
--    an erased account: neither is recreated.
-- 4. EXECUTE on profiles.creator_layer_a(uuid) (0319 §2: SECURITY INVOKER, owned by the migration role)
--    granted to influx_agent and influx_admin (S-6): the anonymous view of a creator record, through THE
--    module of the projection; the policies of the agent decide what the function reads. NO GRANT of a
--    table nor of a column (S-6 (2)): the agent already reads the storefront, its lists, its lines, its
--    audience bands, the visuals and the badges in aal2 (0216, 0217, 0242, 0244).
-- 5. End-state assertions: the door (owner, mode, volatility, search_path, static SQL, its gates, EXECUTE
--    for influx_creator alone, unreachable by every other role); the callers of creator_layer_a()
--    EXACTLY influx_admin, influx_agent, influx_creator and influx_creator_search_definer, never
--    influx_advertiser, influx_app nor influx_worker (S-6 (1)); the two constraints; the owner without
--    member nor CREATE.
--
-- RIGHTS (03 I-4, signalled; modele-secu.md §4): one SECURITY DEFINER function, EXECUTE for
-- influx_creator, revoked from public, anon, authenticated, service_role; one EXECUTE of an invoker
-- function to influx_agent and influx_admin. The owner of the door already reads and writes what it
-- needs (0314 §5, 0317 §4.1): no GRANT of a table, a column nor a policy.
--
-- EC-RUD-07 (micro-gaps, the safest choice):
--   EC-RUD-07-1  the title and the deadline served are the snapshot's (payload title,
--                applicationsCloseOn), what the record of each campaign serves; the order reads the
--                live applications_close_on, the column visible_campaigns() decides on.
--   EC-RUD-07-2  the anchor reads search.brand_public_row() as read_open_campaign() does (a lateral
--                select tested for NULL), so that the page never exists where the record does not.
--   EC-RUD-07-3  « ancrage compris » is read as: the anchor is one of the campaigns of the brand, ranked
--                by its deadline like the others; beyond 10, `more` (the record serves the anchor itself).
--
-- ROLLBACK (before any line `brand_page` is written): drop function
-- search.read_open_campaigns_of_brand(uuid); revoke execute on function profiles.creator_layer_a(uuid)
-- from influx_agent, influx_admin; recreate the two constraints as in 0314 §4.
-- =============================================================================

-- 1. The kind of the brand page in the journal of the reads (0314 §4) ------------------------------

alter table search.creator_campaign_reads
  drop constraint if exists creator_campaign_reads_kind,
  drop constraint if exists creator_campaign_reads_coherent;
alter table search.creator_campaign_reads
  add constraint creator_campaign_reads_kind check (kind in ('feed', 'record', 'brand_page')),
  -- a read of the feed names its sort and page, never a campaign, and is never refused; a read of a
  -- record or of the brand page names the campaign asked, never a sort nor a page, and never meets the
  -- cap of pages
  add constraint creator_campaign_reads_coherent check (
    (kind = 'feed' and campaign_id is null and feed_sort is not null and feed_page is not null
     and outcome in ('served', 'page_cap', 'rate_limited'))
    or (kind in ('record', 'brand_page') and campaign_id is not null and feed_sort is null
        and feed_page is null and outcome in ('served', 'refused', 'rate_limited')));

comment on table search.creator_campaign_reads is
  'The reads of the open campaigns by a creator (11 RG22, CA18; l3d/modele.md §6): one line per call '
  'of search.read_open_campaigns() (kind feed: its sort and page), search.read_open_campaign() (kind '
  'record: the campaign asked) or search.read_open_campaigns_of_brand() (kind brand_page, 0337: the '
  'campaign the page is anchored on), its outcome and its instant; the logo is never journaled. Never '
  'served nor notified to the brand (RG40, RG101), never in its export. Written by '
  'influx_campaign_feed_definer only (the doors), read by it for the bucket (modele §5); exported and '
  'deleted by the erasure (influx_privacy_definer, 04 §9). Kept 12 months on read_at (hypothesis, as '
  'the search journal; purge at Lot 6 at the latest). Immutable outside the erasure.';
comment on column search.creator_campaign_reads.campaign_id is
  'The campaign asked by a read of a record, or the anchor of a read of the brand page (0337), visible '
  'or not: no foreign key (a refusal keeps it, RG100). NULL for a read of the feed.';

-- 2. The door of the brand page, as influx_campaign_feed_definer (03 P7 rule 5) ---------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_feed_definer', current_user);
end
$$;
grant create on schema search to influx_campaign_feed_definer;
set role influx_campaign_feed_definer;

-- RU-24, E05b-Q2, S-3, C(48): the open campaigns of the brand of a campaign the creator sees
create or replace function search.read_open_campaigns_of_brand(p_campaign_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller   uuid;
  v_retry    integer;
  v_journal  boolean;
  v_brand    uuid;
  v_items    jsonb;
  v_more     boolean;
begin
  v_caller := search.require_campaign_reader();
  if p_campaign_id is null then
    raise exception 'invalid_parameter'
      using errcode = 'invalid_parameter_value', detail = 'campaign';
  end if;

  -- S-3 (3): the bucket before any read, the refusal journaled once per window (L3DS-1)
  select b.retry_after_seconds, b.journal_refusal into v_retry, v_journal
    from search.campaign_read_retry_after(v_caller) b;
  if v_retry is not null then
    if v_journal then
      insert into search.creator_campaign_reads (creator_account_id, kind, campaign_id, outcome)
      values (v_caller, 'brand_page', p_campaign_id, 'rate_limited');
    end if;
    return pg_catalog.jsonb_build_object('outcome', 'rate_limited', 'retryAfterSeconds', v_retry);
  end if;

  -- S-3 (2): the anchor at the exact predicate of read_open_campaign() (0315 §2.3): visible to the
  -- caller, open, its brand profile published (EC-RUD-07-2)
  select v.advertiser_account_id
    into v_brand
    from search.visible_campaigns(v_caller) v
    cross join lateral (select search.brand_public_row(v.advertiser_account_id) as brand) b
   where v.campaign_id = p_campaign_id
     and not v.applications_closed
     and b.brand is not null;

  -- RG24, T14: unknown, greyed, paused, closed, of a brand suspended or unpublished, of a refused
  -- sector, of a blocked pair: one answer, journaled with the id asked
  if v_brand is null then
    insert into search.creator_campaign_reads (creator_account_id, kind, campaign_id, outcome)
    values (v_caller, 'brand_page', p_campaign_id, 'refused');
    return pg_catalog.jsonb_build_object('outcome', 'refused');
  end if;

  -- 06 RG4, RG73: the campaigns of THIS brand that THIS creator sees, open, 10 at most; the snapshot's
  -- title and deadline (EC-RUD-07-1); never an identifier of the brand
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'id',          f.campaign_id,
           'publishedOn', pg_catalog.timezone('UTC', f.first_published_at)::date,
           'campaign',    pg_catalog.jsonb_build_object(
                            'title',               s.payload -> 'title',
                            'applicationsCloseOn', s.payload -> 'applicationsCloseOn'))
         order by f.rank) filter (where f.rank <= 10), '[]'::jsonb),
         pg_catalog.count(*) > 10
    into v_items, v_more
    from (select v.campaign_id, v.snapshot_id, v.first_published_at,
                 pg_catalog.row_number() over (
                   order by v.applications_close_on, v.campaign_id) as rank
            from search.visible_campaigns(v_caller) v
           where v.advertiser_account_id = v_brand
             and not v.applications_closed) f
    join campaigns.campaign_published_snapshots s on s.id = f.snapshot_id
   where f.rank <= 11;

  -- RG22: the account, the anchor, the instant; never served nor notified to the brand (RG101)
  insert into search.creator_campaign_reads (creator_account_id, kind, campaign_id, outcome)
  values (v_caller, 'brand_page', p_campaign_id, 'served');
  return pg_catalog.jsonb_build_object('outcome', 'served', 'items', v_items, 'more', v_more);
end
$$;

comment on function search.read_open_campaigns_of_brand(uuid) is
  'RUD-07, RU-24, E05b-Q2, S-3, 03 C(48) (0337): the brand page of the calling creator under the '
  'campaign p_campaign_id (search.require_campaign_reader: 42501 otherwise, nothing journaled; 22023 '
  'for a NULL id). Under the bucket of the account (search.campaign_read_retry_after): {outcome: '
  'rate_limited, retryAfterSeconds}, its line written once per account in the window that refuses; an '
  'anchor that read_open_campaign() would refuse (not visible, greyed, brand unpublished): {outcome: '
  'refused}, one body; otherwise {outcome: served, items: [{id, publishedOn, campaign: {title, '
  'applicationsCloseOn}}], more}: the visible and open campaigns of the same brand, the anchor '
  'included, applications_close_on ascending then id, 10 at most, more when an 11th exists, title and '
  'deadline of the current snapshot. Never an identifier of the brand, its website nor a contact. '
  'Every other outcome writes its line of search.creator_campaign_reads (kind brand_page, the id '
  'asked). SECURITY DEFINER owned by influx_campaign_feed_definer, empty search_path; EXECUTE for '
  'influx_creator only.';

revoke all on function search.read_open_campaigns_of_brand(uuid)
  from public, anon, authenticated, service_role;
grant execute on function search.read_open_campaigns_of_brand(uuid) to influx_creator;

reset role;
revoke create on schema search from influx_campaign_feed_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_feed_definer', current_user);
end
$$;

-- 3. E-5 read again: the export and the erasure take every line of the account, whatever its kind
-- (0325 §9: privacy.export_document() `campaign_reads`, privacy.execute_request() step 3 nonies); the
-- kind brand_page is exported as it is written. Nothing recreated.

-- 4. Layer A read by an agent, for the anonymous view of a record (S-6) -----------------------------

grant execute on function profiles.creator_layer_a(uuid) to influx_agent, influx_admin;

comment on function profiles.creator_layer_a(uuid) is
  'l3e/modele.md §2 (0319; 07 RG102, RG104; fiche L3E invariant 2): THE source of layer A of the '
  'creator p_account_id, the query of readProjectionLayerA() moved as it was: the storefront, its '
  'lists, its projected lines (listed, or every line of a profile never published) with the holding '
  'badges, its audience bands and its approved visuals (id, caption), plus its status and the key of '
  'each line (lineKey), which never leave apps/api nor the door; NULL without a storefront the '
  'caller may read. Never the identity, a handle, a URL, an exact figure, public_ref nor the region. '
  'SECURITY INVOKER (the rights of the caller decide what it reads) owned by the migration role; '
  'EXECUTE for influx_creator (the preview), influx_creator_search_definer (the card of the door) and, '
  'from 0337 (RUD-07, S-6), influx_agent and influx_admin (the anonymous view of a creator record).';

-- 5. End-state assertions (03 P7; modele-secu.md S-3, S-6, RUD-T07.1, RUD-T07.6, RUD-T07.7) ----------

do $$
declare
  c_fn constant regprocedure := 'search.read_open_campaigns_of_brand(uuid)'::regprocedure;
  c_layer constant regprocedure := 'profiles.creator_layer_a(uuid)'::regprocedure;
  c_owner constant text := 'influx_campaign_feed_definer';
  c_dynamic constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_bad  text;
begin
  -- the door: owner, mode, volatility, empty search_path, static SQL, its two gates
  if (select pg_catalog.pg_get_userbyid(p.proowner) from pg_catalog.pg_proc p where p.oid = c_fn)
       <> c_owner
     or not (select p.prosecdef from pg_catalog.pg_proc p where p.oid = c_fn)
     or (select p.provolatile::text from pg_catalog.pg_proc p where p.oid = c_fn) <> 'v'
     or (select p.proconfig from pg_catalog.pg_proc p where p.oid = c_fn)
          is distinct from array['search_path=""']
     or (select p.prosrc ~* c_dynamic from pg_catalog.pg_proc p where p.oid = c_fn)
     or (select p.prosrc not like '%search.require_campaign_reader()%'
                or p.prosrc not like '%search.campaign_read_retry_after(v_caller)%'
                or p.prosrc not like '%search.visible_campaigns(v_caller)%'
           from pg_catalog.pg_proc p where p.oid = c_fn) then
    raise exception 'search.read_open_campaigns_of_brand() must be SECURITY DEFINER, VOLATILE, owned '
                    'by influx_campaign_feed_definer, empty search_path, static, gated';
  end if;

  -- RUD-T07.1: EXECUTE for influx_creator alone
  select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
    into v_bad
    from pg_catalog.pg_proc p,
         pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
   where p.oid = c_fn
     and a.privilege_type = 'EXECUTE'
     and a.grantee <> p.proowner
     and (a.grantee = 0 or a.grantee::regrole::text <> 'influx_creator');
  if v_bad is not null then
    raise exception 'search.read_open_campaigns_of_brand() executable by: %', v_bad;
  end if;
  select string_agg(r, ', ') into v_bad
    from unnest(array['influx_advertiser', 'influx_agent', 'influx_admin', 'influx_app',
                      'influx_worker']) r
   where pg_catalog.has_function_privilege(r, c_fn, 'EXECUTE');
  if v_bad is not null then
    raise exception 'search.read_open_campaigns_of_brand() reachable by: %', v_bad;
  end if;

  -- S-6 (1), RUD-T07.7: the callers of layer A, exactly four, never the brand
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
  if (select p.prosecdef from pg_catalog.pg_proc p where p.oid = c_layer) then
    raise exception 'profiles.creator_layer_a() must stay SECURITY INVOKER (S-6)';
  end if;
  select string_agg(r, ', ') into v_bad
    from unnest(array['influx_advertiser', 'influx_app', 'influx_worker']) r
   where pg_catalog.has_function_privilege(r, c_layer, 'EXECUTE');
  if v_bad is not null then
    raise exception 'profiles.creator_layer_a() reachable by: % (S-6)', v_bad;
  end if;

  -- RUD-T07.6: the two constraints name the kind brand_page
  if not exists (select 1 from pg_catalog.pg_constraint c
                  where c.conrelid = 'search.creator_campaign_reads'::regclass
                    and c.conname = 'creator_campaign_reads_kind'
                    and pg_catalog.pg_get_constraintdef(c.oid) like '%brand_page%')
     or not exists (select 1 from pg_catalog.pg_constraint c
                     where c.conrelid = 'search.creator_campaign_reads'::regclass
                       and c.conname = 'creator_campaign_reads_coherent'
                       and pg_catalog.pg_get_constraintdef(c.oid) like '%brand_page%') then
    raise exception 'the constraints of search.creator_campaign_reads do not name brand_page';
  end if;

  -- L2DS-5 extended: no dynamic SQL in a function of the owner of the doors
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_catalog.pg_proc p
   where p.proowner = c_owner::regrole
     and p.prosrc ~* c_dynamic;
  if v_bad is not null then
    raise exception 'L2DS-5: dynamic SQL in a function of influx_campaign_feed_definer: %', v_bad;
  end if;

  -- the owner left without a usable member nor CREATE (03 P7)
  if exists (select 1 from pg_catalog.pg_auth_members m
              where m.roleid = c_owner::regrole and (m.inherit_option or m.set_option))
     or pg_catalog.has_schema_privilege(c_owner, 'search', 'CREATE') then
    raise exception 'influx_campaign_feed_definer left with a member or CREATE by 0337';
  end if;
  if (select r.rolcanlogin from pg_catalog.pg_roles r where r.rolname = c_owner) then
    raise exception 'influx_campaign_feed_definer must be NOLOGIN (03 P7)';
  end if;
end
$$;
