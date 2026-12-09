-- =============================================================================
-- 0341_campaigns_photos_reads
-- -----------------------------------------------------------------------------
-- Lot 3bis / RUG fix-9 (jalons/rug/fix-9.md; D99, founder 2026-12-08: « visibles dans l'aperçu « Ce
-- que voit un créateur », sur la fiche créateur de la campagne et sur la carte C48 du fil (première
-- photo) », readings (b), (c) of the annex § Recette du fondateur (F1); 09 RG45, RG98, RG102; 11 RG15,
-- RG24; 18 T14, TM5.6). The photos of a campaign enter what a creator reads: the creator view carries
-- them, hence the snapshot of a publication; a creator reads a photo of the CURRENT snapshot of a
-- visible campaign through a door of the schema search, as the logo of its brand; an agent reads a
-- photo of a campaign under his live claim of its entry of queue 7, or from its record, through a
-- journaled door, one register line per photo read. Signalled I-4 (03): an audit code, a function
-- recreated, two SECURITY DEFINER doors and their EXECUTE, column GRANTs and their policies.
--
-- 1. Code campaign.photo_read (campaigns, campaign, sensitive, exported): an agent reads the bytes of
--    one photo of a campaign, payload {context, photo_id}, never the key (D60); its subject is the
--    campaign, so the line reads in its history (as campaign.record_read, 0309).
-- 2. campaigns.campaign_creator_view(uuid) recreated at the same signature, mode and owner (0305): a
--    33rd key `photos`, the STORED photos in their places, [{id, position}] ordered by position, []
--    without one; never the key, a size, a checksum nor a date. The snapshot of a publication is its
--    output (0308, 0313): it carries them from now on; a snapshot published before keeps none.
-- 3. Who reads which columns of campaigns.campaign_photos, each right with its policy (RLS forced):
--    - influx_campaign_review_definer (id, campaign_id, object_key, state, position, width, height):
--      the creator view it computes at the publication, and the door of the agent; the photos of a
--      campaign it reads (never a withdrawn one, never of the caller's own account, 0339);
--    - influx_agent, influx_admin (id, campaign_id, state, position), aal2: the photos of a campaign
--      they read (the entry of queue 7 and the record list them); NEVER the key, the sides, the sizes
--      nor the dates: the bytes go through the door of section 5;
--    - influx_campaign_feed_definer (id, campaign_id, object_key, state, width, height): a STORED
--      photo listed by the CURRENT snapshot of a published campaign, nothing else.
-- 4. search.read_open_campaign_photo(campaign, photo) -> (visible, object_key, width, height): the
--    regime of read_open_campaign_brand_logo (0314 §7.3): the caller first (42501), the parameters
--    (22023), then a STORED photo listed by the current snapshot of a campaign of
--    search.visible_campaigns; an open campaign any photo of its snapshot, a greyed one (RG26) its
--    first alone (the card); visible false otherwise, one answer for every case (RG24, T14). Outside
--    the bucket of the account, never journaled (EC-RUG-fix-9-1). SECURITY DEFINER owned by
--    influx_campaign_feed_definer, STABLE, empty search_path; EXECUTE for influx_creator only.
-- 5. campaigns.read_campaign_photo_for_agent(campaign, photo, context) -> (object_key, width, height):
--    the model of 0335: the caller by campaigns.require_campaign_agent(false) (an active agent or
--    admin in aal2, 42501); context review_entry (the OPEN entry of queue 7 of the campaign under the
--    caller's LIVE claim) or campaign_record (its record), 22023 otherwise; a STORED photo of THIS
--    campaign, which the owner reads (never withdrawn, never of the caller's own account); else
--    42501, one answer, no line; one line campaign.photo_read {context, photo_id} on the campaign, in
--    the transaction that hands the key to apps/api. VOLATILE SECURITY DEFINER owned by
--    influx_campaign_review_definer; EXECUTE for influx_agent and influx_admin.
-- 6. End-state assertions.
--
-- Refusals of the doors (the MESSAGE is the code, the DETAIL its precision): 42501 forbidden (the
-- caller; for the agent's door every photo it does not serve, one answer, T14); 22023
-- invalid_parameter (DETAIL campaign or photo, a NULL), unknown context (DETAIL context).
--
-- EC-RUG-fix-9 (micro-gaps, the safest choice):
--   EC-RUG-fix-9-1  « au régime de brand-logo » read whole for the creator: outside the bucket of the
--                   account and never journaled, as the logo (l3d/modele §6: the journal is the feed
--                   and the record, F3 without object); the record and the feed that serve the
--                   snapshot listing the photos are journaled (RG22). « seau » read as the bucket
--                   portfolio of Storage (the word of fix-7), « registre » as the agent's.
--   EC-RUG-fix-9-2  A greyed campaign (RG26) serves the first photo of its snapshot alone: its card
--                   shows it, it has no record (CA9).
--   EC-RUG-fix-9-3  The agent's door checks the live claim without taking a lock (FOR UPDATE would
--                   queue a read behind a decision); the line names the context it was read in.
--   EC-RUG-fix-9-4  Agent and admin read the four columns of every photo row of a campaign they read,
--                   whatever its state (the brand's own policy has no state either); the entry and
--                   the record list the stored ones (apps/api), the bytes are the door's alone.
--   EC-RUG-fix-9-5  A snapshot published before 0341 holds no key `photos`: it showed none, apps/api
--                   reads it as [] (never rewritten: a snapshot is immutable, its hash what was
--                   shown).
--   EC-RUG-fix-9-6  The feed definer's policy names the photo in the CURRENT snapshot of a published
--                   campaign (jsonb containment on its id): a photo stored outside the snapshot is
--                   unreachable by that role, a second line behind the door.
--
-- ROLLBACK (no personal data written by this file but the register lines it journals): drop function
-- search.read_open_campaign_photo(uuid, uuid) and campaigns.read_campaign_photo_for_agent(uuid, uuid,
-- text); drop the policies of section 3 and revoke their column grants; recreate
-- campaigns.campaign_creator_view(uuid) as in 0305 (32 keys; snapshots published meanwhile keep their
-- photos, read by no route once the doors are gone); the code campaign.photo_read stays referenced by
-- the lines it journaled (is_active = false, never deleted).
-- =============================================================================

-- 1. The code of the register (D99; 0302: export_class named) ---------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  -- D99 (b), RG5: an agent reads the bytes of one photo of a campaign it examines or opens (codes only)
  ('campaign.photo_read', 'campaigns', 'campaign', 'sensitive', 'exported')
on conflict (code) do nothing;

-- 2. The creator view carries the photos (D99; 09 RG98, RG102; TM5.6) ----------------------------------
-- Every key of 0305 unchanged, in its order; `photos` last.

create or replace function campaigns.campaign_creator_view(p_campaign_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_view  jsonb;
begin
  -- an ALLOW-LIST: every key always present, null or []; never the currency, a band, the total
  -- budget, the internal reference, the declaration, the sensitivity, the state, an identifier of
  -- the campaign, the brand or an account; a photo by its own identifier and place alone
  select pg_catalog.jsonb_build_object(
    'title',                     c.title,
    'campaignType',              c.campaign_type_code,
    'publicSummary',             c.public_summary,
    'brief',                     c.brief,
    'productDescription',        c.product_description,
    'productSector',             c.sector_code,
    'restrictions',              c.restrictions,
    'keyMessages',               coalesce((select pg_catalog.jsonb_agg(m.body order by m.position)
                                             from campaigns.campaign_key_messages m
                                            where m.campaign_id = c.id), '[]'::jsonb),
    'productIsSent',             c.product_is_sent,
    'creatorKeepsProduct',       c.creator_keeps_product,
    'shippingCostsBorneBy',      c.shipping_costs_borne_by,
    'deliverables',              coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                                    'networkCode', d.network_code,
                                                    'formatCode',  d.format_code,
                                                    'quantity',    d.quantity) order by d.slot)
                                             from campaigns.campaign_deliverables d
                                            where d.campaign_id = c.id), '[]'::jsonb),
    -- RG35: the networks follow from the deliverables (EC-L3B-05-4)
    'networks',                  coalesce((select pg_catalog.jsonb_agg(n.network_code
                                                                       order by n.first_slot)
                                             from (select d.network_code, pg_catalog.min(d.slot) as first_slot
                                                     from campaigns.campaign_deliverables d
                                                    where d.campaign_id = c.id
                                                    group by d.network_code) n), '[]'::jsonb),
    'usageRights',               c.usage_rights_code,
    'usageRightsDuration',       c.usage_rights_duration_band,
    'usageRightsTerritoryScope', c.usage_rights_territory_scope,
    'usageRightsTerritories',    coalesce((select pg_catalog.jsonb_agg(u.country_code order by u.slot)
                                             from campaigns.campaign_usage_territories u
                                            where u.campaign_id = c.id), '[]'::jsonb),
    'exclusivity',               c.exclusivity_band,
    'contentReviewDelay',        c.content_review_delay,
    'audienceCountries',         coalesce((select pg_catalog.jsonb_agg(a.country_code order by a.slot)
                                             from campaigns.campaign_audience_countries a
                                            where a.campaign_id = c.id), '[]'::jsonb),
    'audienceLanguages',         coalesce((select pg_catalog.jsonb_agg(l.language_code
                                                                       order by l.language_code)
                                             from campaigns.campaign_audience_languages l
                                            where l.campaign_id = c.id), '[]'::jsonb),
    'audienceTopics',            coalesce((select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                                             from campaigns.campaign_topics t
                                            where t.campaign_id = c.id), '[]'::jsonb),
    'audienceBands',             coalesce((select pg_catalog.jsonb_agg(b.audience_band_code
                                                                       order by b.audience_band_code)
                                             from campaigns.campaign_audience_bands b
                                            where b.campaign_id = c.id), '[]'::jsonb),
    'audienceAgeBands',          coalesce((select pg_catalog.jsonb_agg(g.age_band_code
                                                                       order by g.age_band_code)
                                             from campaigns.campaign_audience_age_bands g
                                            where g.campaign_id = c.id), '[]'::jsonb),
    'audienceGender',            c.audience_gender_code,
    'remunerationKind',          c.remuneration_kind,
    'creatorsWanted',            c.creators_wanted,
    'applicationsCloseOn',       c.applications_close_on,
    'contentDueOn',              c.content_due_on,
    'startsOn',                  c.starts_on,
    'endsOn',                    c.ends_on,
    'requestedItems',            coalesce((select pg_catalog.jsonb_agg(r.item_code order by r.slot)
                                             from campaigns.campaign_requested_items r
                                            where r.campaign_id = c.id), '[]'::jsonb),
    -- D99 (0341): the stored photos in their places, the order of deposit (0340); never the key
    'photos',                    coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                                    'id',       p.id,
                                                    'position', p.position) order by p.position)
                                             from campaigns.campaign_photos p
                                            where p.campaign_id = c.id
                                              and p.state = 'stored'), '[]'::jsonb))
    into v_view
    from campaigns.campaigns c
   where c.id = p_campaign_id;
  -- a campaign the caller does not see answers as an unknown one (T14)
  if v_view is null then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  return v_view;
end
$$;

comment on function campaigns.campaign_creator_view(uuid) is
  'modele §6, 09 CA68, RG98, RG102, D78 (0305; 0341, D99): what a creator sees of the campaign '
  'p_campaign_id, an ALLOW-LIST whose 33 keys are always present (null or []): title, campaignType, '
  'publicSummary, brief, productDescription, productSector, restrictions, keyMessages, productIsSent, '
  'creatorKeepsProduct, shippingCostsBorneBy, deliverables, networks (deduced, RG35), usageRights, '
  'usageRightsDuration, usageRightsTerritoryScope, usageRightsTerritories, exclusivity, '
  'contentReviewDelay, audienceCountries, audienceLanguages, audienceTopics, audienceBands, '
  'audienceAgeBands, audienceGender, remunerationKind, creatorsWanted, applicationsCloseOn, '
  'contentDueOn, startsOn, endsOn, requestedItems, photos (the stored photos [{id, position}] by '
  'position, 0341). NEVER the currency, a band, the total budget, the internal reference, the '
  'declaration of RG85, the sensitivity, the state, an identifier of the campaign, the brand or an '
  'account, max_applications nor the key of a photo. A campaign the caller does not see: 42501 '
  'forbidden. STABLE, SECURITY INVOKER (the rights and policies of its caller); EXECUTE for '
  'influx_advertiser (the preview) and influx_campaign_review_definer (the snapshot of a publication).';

-- 3. Who reads the photos (D99; RLS forced since 0340) ------------------------------------------------

-- 3.1 The owner of queue 7 and of the record: the creator view at the publication, the agent's door
grant select (id, campaign_id, object_key, state, position, width, height)
   on campaigns.campaign_photos to influx_campaign_review_definer;

drop policy if exists campaign_photos_campaign_review_definer_select on campaigns.campaign_photos;
create policy campaign_photos_campaign_review_definer_select on campaigns.campaign_photos
  for select to influx_campaign_review_definer
  using (exists (select 1 from campaigns.campaigns c
                  where c.id = campaign_photos.campaign_id
                    and c.advertiser_account_id is distinct from (select influx.current_account_id())));

-- 3.2 Agent and admin (aal2, never their own account): the identifier, the place and the state of
-- the photos of a campaign they read (a withdrawn one is unknown to them, 0339); never the key
grant select (id, campaign_id, state, position)
   on campaigns.campaign_photos to influx_agent, influx_admin;

drop policy if exists campaign_photos_internal_select on campaigns.campaign_photos;
create policy campaign_photos_internal_select on campaigns.campaign_photos
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and exists (select 1 from campaigns.campaigns c
                      where c.id = campaign_photos.campaign_id
                        and c.advertiser_account_id is distinct from
                              (select influx.current_account_id())));

-- 3.3 The owner of the creator's doors: a stored photo of the CURRENT snapshot of a published
-- campaign, nothing else (EC-RUG-fix-9-6)
grant select (id, campaign_id, object_key, state, width, height)
   on campaigns.campaign_photos to influx_campaign_feed_definer;

drop policy if exists campaign_photos_campaign_feed_definer_select on campaigns.campaign_photos;
create policy campaign_photos_campaign_feed_definer_select on campaigns.campaign_photos
  for select to influx_campaign_feed_definer
  using (state = 'stored'
         and exists (select 1
                       from campaigns.campaigns c
                       join campaigns.campaign_published_snapshots s
                         on s.id = c.current_snapshot_id
                      where c.id = campaign_photos.campaign_id
                        and c.status = 'published'
                        and s.payload -> 'photos' @> pg_catalog.jsonb_build_array(
                              pg_catalog.jsonb_build_object('id', campaign_photos.id))));

comment on table campaigns.campaign_photos is
  'The photos of a campaign (D99, 0340; 09 RG45 amended; 04 §5.4): three at most, optional, one row per '
  'object of the private bucket portfolio (reused, D99 (d)), written BEFORE the object. object_key, '
  'generated: campaign/<id>.webp (T9.3, T9.9; neither account, brand nor campaign). Written by the doors '
  'of the brand (0340) on a draft or refused campaign only (the freeze of 0303), the order of deposit '
  'kept, a removal compacting the places; withdrawn with its campaign (fix-5), purged by the task '
  'storage_purge after portfolio_retention_days, at once by the erasure. Read by its brand while it '
  'reads the campaign; exported without its key. 0341 (fix-9): the stored ones enter the creator view, '
  'hence the snapshot; agent and admin read (id, campaign_id, state, position), the bytes through the '
  'journaled door campaigns.read_campaign_photo_for_agent(); a creator NOTHING, the bytes of a photo of '
  'the current snapshot through search.read_open_campaign_photo().';

-- 4. The creator's door, as influx_campaign_feed_definer (03 P7 rule 5) --------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_feed_definer', current_user);
end
$$;
grant create on schema search to influx_campaign_feed_definer;
set role influx_campaign_feed_definer;

-- 4.1 A photo of the current snapshot of a visible campaign (D99; the regime of the logo, 0314 §7.3)
create or replace function search.read_open_campaign_photo(p_campaign_id uuid, p_photo_id uuid)
returns table (
  visible     boolean,
  object_key  text,
  width       integer,
  height      integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller  uuid;
  v_photo   record;
begin
  v_caller := search.require_campaign_reader();
  if p_campaign_id is null then
    raise exception 'invalid_parameter'
      using errcode = 'invalid_parameter_value', detail = 'campaign';
  end if;
  if p_photo_id is null then
    raise exception 'invalid_parameter'
      using errcode = 'invalid_parameter_value', detail = 'photo';
  end if;

  -- a stored photo the CURRENT snapshot lists (D99 (c)); an open campaign any of them, a greyed one
  -- its first alone, the photo of its card (RG26, EC-RUG-fix-9-2)
  select p.object_key, p.width, p.height into v_photo
    from search.visible_campaigns(v_caller) v
    join campaigns.campaign_published_snapshots s on s.id = v.snapshot_id
    join campaigns.campaign_photos p on p.campaign_id = v.campaign_id
   where v.campaign_id = p_campaign_id
     and p.id = p_photo_id
     and p.state = 'stored'
     and case when v.applications_closed
              then s.payload -> 'photos' -> 0 ->> 'id' = p_photo_id::text
              else s.payload -> 'photos' @> pg_catalog.jsonb_build_array(
                     pg_catalog.jsonb_build_object('id', p_photo_id))
         end;
  if not found then
    -- unknown, of another campaign, outside the snapshot, a campaign paused, closed, unpublished or
    -- of a brand suspended: one answer (RG24, T14)
    return query select false, null::text, null::integer, null::integer;
    return;
  end if;
  return query select true, v_photo.object_key, v_photo.width::integer, v_photo.height::integer;
end
$$;

comment on function search.read_open_campaign_photo(uuid, uuid) is
  'D99, 0341 (09 RG45; 11 RG24, RG26; 18 T14): one row (visible, object_key, width, height) for the '
  'calling creator (search.require_campaign_reader: 42501 otherwise; 22023 for a NULL id, DETAIL '
  'campaign or photo): a STORED photo listed by the CURRENT snapshot of a campaign of '
  'search.visible_campaigns, any of them for an open campaign, the first alone for a greyed one '
  '(its card); visible false, nulls, for any other photo or campaign, known or not. Outside the '
  'bucket of the account, never journaled (the regime of the logo, EC-RUG-fix-9-1). SECURITY DEFINER '
  'owned by influx_campaign_feed_definer, empty search_path; EXECUTE for influx_creator only.';

revoke all on function search.read_open_campaign_photo(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function search.read_open_campaign_photo(uuid, uuid) to influx_creator;

reset role;
revoke create on schema search from influx_campaign_feed_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_feed_definer', current_user);
end
$$;

-- 5. The agent's door, as influx_campaign_review_definer (03 P7 rule 5; the model of 0335) -----------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_review_definer', current_user);
end
$$;
grant create on schema campaigns to influx_campaign_review_definer;
set role influx_campaign_review_definer;

create or replace function campaigns.read_campaign_photo_for_agent(
  p_campaign_id  uuid,
  p_photo_id     uuid,
  p_context      text)
returns table (
  object_key  text,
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
  v_caller  uuid := campaigns.require_campaign_agent(false);
  v_photo   record;
begin
  if p_context is null or p_context not in ('review_entry', 'campaign_record') then
    raise exception 'unknown context'
      using errcode = 'invalid_parameter_value', detail = 'context';
  end if;

  -- a stored photo of THIS campaign, which the owner reads (never withdrawn, never of the caller's
  -- own account, 0339); under review_entry, the open entry of the campaign under the caller's LIVE
  -- claim (09 RG88, 15 C2; EC-RUG-fix-9-3)
  select p.object_key, p.width, p.height into v_photo
    from campaigns.campaign_photos p
    join campaigns.campaigns c on c.id = p.campaign_id
   where p.id = p_photo_id
     and p.campaign_id = p_campaign_id
     and p.state = 'stored'
     and c.advertiser_account_id is distinct from v_caller
     and (p_context = 'campaign_record'
          or exists (select 1
                       from campaigns.campaign_review_entries e
                      where e.campaign_id = c.id
                        and e.state = 'open'
                        and e.claimed_by_account_id = v_caller
                        and e.claim_expires_at > pg_catalog.now()));
  if not found then
    -- one answer for unknown, not stored, of another campaign, withdrawn, the caller's own, no claim
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- one nominative line per photo, on the campaign, in the transaction that hands the key over
  perform audit.append('campaign.photo_read', 'campaign', p_campaign_id,
                       pg_catalog.jsonb_build_object('context', p_context,
                                                     'photo_id', p_photo_id));
  return query select v_photo.object_key, v_photo.width::integer, v_photo.height::integer;
end
$$;

comment on function campaigns.read_campaign_photo_for_agent(uuid, uuid, text) is
  'D99 (b), 0341 (09 RG5; the model of 0335): an active agent or admin in aal2 '
  '(campaigns.require_campaign_agent) asks for the bytes of ONE stored photo of the campaign '
  'p_campaign_id, which is not of his own account nor withdrawn; p_context review_entry (the open '
  'entry of queue 7 of the campaign under his live claim) or campaign_record (its record), 22023 '
  'otherwise. Writes campaign.photo_read {context, photo_id} on the campaign and returns '
  '(object_key, width, height) for apps/api to relay the bytes (never an URL, never the key in a '
  'line). 42501, one answer, no line, for any other photo. SECURITY DEFINER owned by '
  'influx_campaign_review_definer, empty search_path; EXECUTE for influx_agent and influx_admin.';

revoke all on function campaigns.read_campaign_photo_for_agent(uuid, uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function campaigns.read_campaign_photo_for_agent(uuid, uuid, text)
  to influx_agent, influx_admin;

reset role;
revoke create on schema campaigns from influx_campaign_review_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_review_definer', current_user);
end
$$;

-- 6. End-state assertions (03 P7, P8; D99) ------------------------------------------------------------

do $$
declare
  c_table    constant regclass := 'campaigns.campaign_photos'::regclass;
  c_view     constant regprocedure := 'campaigns.campaign_creator_view(uuid)'::regprocedure;
  c_creator  constant regprocedure := 'search.read_open_campaign_photo(uuid, uuid)'::regprocedure;
  c_agent    constant regprocedure :=
    'campaigns.read_campaign_photo_for_agent(uuid, uuid, text)'::regprocedure;
  c_dynamic  constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_def      record;
  v_bad      text;
begin
  -- the creator view: invoker, its owner, empty search_path, the photos named
  if (select p.prosecdef from pg_catalog.pg_proc p where p.oid = c_view)
     or (select p.proconfig from pg_catalog.pg_proc p where p.oid = c_view)
          is distinct from array['search_path=""']
     or (select p.prosrc not like '%campaigns.campaign_photos%' from pg_catalog.pg_proc p
          where p.oid = c_view) then
    raise exception 'campaigns.campaign_creator_view() must be SECURITY INVOKER, empty search_path, '
                    'with its photos';
  end if;
  select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
    into v_bad
    from pg_catalog.pg_proc p,
         pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
   where p.oid = c_view
     and a.privilege_type = 'EXECUTE'
     and a.grantee <> p.proowner
     and (a.grantee = 0 or a.grantee::regrole::text not in ('influx_advertiser',
                                                            'influx_campaign_review_definer'));
  if v_bad is not null then
    raise exception 'campaigns.campaign_creator_view() executable by: %', v_bad;
  end if;

  -- the two doors: their owner, SECURITY DEFINER, their volatility, empty search_path, static SQL,
  -- their gate, EXECUTE for their callers alone
  for v_def in
    select * from (values
      (c_creator, 'influx_campaign_feed_definer', 's', 'search.require_campaign_reader()',
       array['influx_creator']),
      (c_agent, 'influx_campaign_review_definer', 'v', 'campaigns.require_campaign_agent(false)',
       array['influx_agent', 'influx_admin'])
    ) as d (fn, owner, volatility, gate, callers)
  loop
    if (select pg_catalog.pg_get_userbyid(p.proowner) from pg_catalog.pg_proc p
         where p.oid = v_def.fn) <> v_def.owner
       or not (select p.prosecdef from pg_catalog.pg_proc p where p.oid = v_def.fn)
       or (select p.provolatile::text from pg_catalog.pg_proc p where p.oid = v_def.fn)
            <> v_def.volatility
       or (select p.proconfig from pg_catalog.pg_proc p where p.oid = v_def.fn)
            is distinct from array['search_path=""']
       or (select p.prosrc ~* c_dynamic from pg_catalog.pg_proc p where p.oid = v_def.fn)
       or (select p.prosrc not like '%' || v_def.gate || '%'
             from pg_catalog.pg_proc p where p.oid = v_def.fn) then
      raise exception '% must be SECURITY DEFINER owned by %, empty search_path, static, gated',
        v_def.fn, v_def.owner;
    end if;
    select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
      into v_bad
      from pg_catalog.pg_proc p,
           pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
     where p.oid = v_def.fn
       and a.privilege_type = 'EXECUTE'
       and a.grantee <> p.proowner
       and (a.grantee = 0 or not (a.grantee::regrole::text = any (v_def.callers)));
    if v_bad is not null then
      raise exception '% executable by: %', v_def.fn, v_bad;
    end if;
  end loop;

  -- the photos: nothing for a creator, a login or a system role; agent and admin read four columns,
  -- never the key, and write nothing
  select string_agg(r.rolname, ', ' order by r.rolname) into v_bad
    from pg_catalog.pg_roles r
   where r.rolname in ('influx_creator', 'influx_app', 'influx_auth', 'influx_worker', 'influx_ops',
                       'influx_privacy', 'anon', 'authenticated', 'service_role')
     and (pg_catalog.has_table_privilege(r.oid, c_table,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(r.oid, c_table, 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'campaigns.campaign_photos reached by: %', v_bad;
  end if;
  select string_agg(r || '.' || a.attname, ', ') into v_bad
    from unnest(array['influx_agent', 'influx_admin']) r,
         pg_catalog.pg_attribute a
   where a.attrelid = c_table and a.attnum > 0 and not a.attisdropped
     and pg_catalog.has_column_privilege(r, c_table, a.attname, 'SELECT')
     and a.attname not in ('id', 'campaign_id', 'state', 'position');
  if v_bad is not null then
    raise exception 'agent or admin read a column of the photos beyond the four of 0341: %', v_bad;
  end if;
  if pg_catalog.has_table_privilege('influx_agent', c_table,
                                    'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
     or pg_catalog.has_table_privilege('influx_admin', c_table,
                                       'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
     or pg_catalog.has_any_column_privilege('influx_agent', c_table, 'INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_admin', c_table, 'INSERT, UPDATE, REFERENCES') then
    raise exception 'agent or admin write campaigns.campaign_photos';
  end if;
  -- the feed definer never reads a size, a checksum, an account nor a date of a photo
  if pg_catalog.has_column_privilege('influx_campaign_feed_definer', c_table, 'checksum', 'SELECT')
     or pg_catalog.has_column_privilege('influx_campaign_feed_definer', c_table,
                                        'advertiser_account_id', 'SELECT')
     or pg_catalog.has_column_privilege('influx_campaign_feed_definer', c_table, 'position', 'SELECT') then
    raise exception 'influx_campaign_feed_definer reads more of the photos than 0341 grants';
  end if;

  -- TM5.6: the creator still reaches nothing of the schema campaigns
  if pg_catalog.has_schema_privilege('influx_creator', 'campaigns', 'USAGE') then
    raise exception 'influx_creator reaches the schema campaigns (TM5.6)';
  end if;

  -- the code, on the campaign, sensitive, with its export class
  if not exists (select 1 from audit.event_types
                  where code = 'campaign.photo_read' and subject_type = 'campaign'
                    and severity = 'sensitive' and export_class = 'exported') then
    raise exception 'the code campaign.photo_read is not loaded as expected';
  end if;

  -- the owners left without a usable member nor CREATE (03 P7)
  if exists (select 1 from pg_catalog.pg_auth_members m
              where m.roleid in ('influx_campaign_feed_definer'::regrole,
                                 'influx_campaign_review_definer'::regrole)
                and (m.inherit_option or m.set_option))
     or pg_catalog.has_schema_privilege('influx_campaign_feed_definer', 'search', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_campaign_review_definer', 'campaigns', 'CREATE') then
    raise exception 'an owner of 0341 left with a member or CREATE';
  end if;
end
$$;
