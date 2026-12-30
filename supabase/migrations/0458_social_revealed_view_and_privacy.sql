-- =============================================================================
-- 0458_social_revealed_view_and_privacy
-- -----------------------------------------------------------------------------
-- SAD line 04 (jalons/sad/modele.md §4, §6, §7; docs/social-apis/04 RG-CONF13, RG-CONF20 to
-- RG-CONF22; 13 RG76, RG77; D46; art. 15, 17 and 20 GDPR). Signalled I-4 (security-reviewed: marker at
-- the grouped review). Reserve SA1-RGPD: the worker wipes the tokens of an erased account but does not
-- yet revoke them at the provider (processRevocationCleanup); required before live.
--
-- 1. RIGHTS of influx_privacy_definer on social (pattern of 0411 §1): USAGE on the schema; SELECT, by a
--    policy each (USING true), on the columns the export serves (connections, connection_history,
--    audience_sharing_consents, audience_sharing_consent_events without request_id, account_snapshots,
--    audience_demographics_snapshots); and, gated on an account already deleted, only: the
--    pseudonymisation and the disconnection of its connections, one connection_history line
--    disconnected account_erased, its consents turned false with one erasure event each, the
--    cancellation of its pending jobs and one revocation_cleanup job per connection, the deletion of
--    its account and audience snapshots and of its contents (their metrics by the cascade of 0414).
--    Nothing on social.oauth_tokens, social.oauth_states, social.providers nor the quota buckets.
-- 2. matching.read_revealed_audience(uuid) (modele §4, Couche I; 13 RG76, RG77): for the brand of a
--    REVEALED introduction, the exact shares of the dimensions the creator shares, line by line,
--    through social.shareable_line_audience (0457, influx_audience_definer): network, handle,
--    dimension, code, share_bp (API), share_percent (declared, EC-SAD-03-7), source and date; never
--    an e-mail nor a telephone (D46); read at every call, a withdrawn consent is gone at the next read
--    (RG-CONF13); an erased creator: no row (EC-L4D-02-2). SECURITY DEFINER owned by
--    influx_intro_owner, the guard of 0427; 42501 introduction_forbidden for anything else (another
--    role, unknown, foreign, not yet revealed). EXECUTE for influx_advertiser only.
-- 3. privacy.export_document(uuid, text[], jsonb) recreated from 0425 §5.1, unchanged but
--    creator_profile.social (present only when one of its lists is not empty, EC-L4A-11-1): its
--    connections (metadata), their history, its consents and their log, its account and audience
--    snapshots; never a token, an OAuth state, a job, an anomaly, a score, the contents of a video
--    (EC-SAD-01-1), an id nor the request id of a consent. export_categories() unchanged (15 keys).
-- 4. privacy.execute_request(uuid, jsonb) recreated from 0411 §4, unchanged but the erasure step
--    3 duodecies (above, section 1) and its register lines social.audience_consent_changed {networkCode,
--    dimensions, source erasure} before account.anonymized. No network call in SQL: the remote
--    revocation is the job of the worker after the commit (modele §6).
-- 5. End-state assertions.
--
-- I-4 rights summary:
--   - influx_advertiser: EXECUTE on matching.read_revealed_audience(uuid), its only new right; still
--     no USAGE on social, nothing on profiles.creator_% (asserted);
--   - influx_intro_owner: USAGE on social (no table right there, asserted) and SELECT (id) on
--     profiles.creator_social_accounts under its reveal policy of 0427 (EC-SAD-04-1); owns the door;
--   - influx_privacy_definer: section 1; owns the two privacy functions as before.
--   Asserted: no role reached from influx_advertiser executes a function of influx_social_definer nor
--   of influx_verification_definer (modele §7, T9.6-O).
--
-- Micro-gaps (EC):
--   EC-SAD-04-1  influx_intro_owner gains SELECT (id) on profiles.creator_social_accounts (the key the
--                rule takes), under its reveal policy of 0427 unchanged.
--   EC-SAD-04-2  the door returns introduction_id first and share_percent beside share_bp (the declared
--                rows carry no basis point, EC-SAD-03-7); slot orders the rows and is not returned.
--   EC-SAD-04-3  the tokens are kept for the revocation_cleanup job, which wipes them after the commit
--                (modele §6); the OAuth states of the erased account are left to their expiry (their
--                consumption requires an active account, 0415) and purged by
--                social.purge_expired_oauth_states.
--   EC-SAD-04-4  the jobs: the pending ones but revocation_cleanup cancelled (0422 pattern), one
--                revocation_cleanup per connection, ON CONFLICT DO NOTHING when one is already pending
--                or processing (the erasure never raises a priority it cannot read).
--   EC-SAD-04-5  every connection of the erased account ends disconnected, disconnect_reason
--                account_erased (a free reason never outlives the erasure); one connection_history
--                line (system, account_erased, {previousStatus}) for a connection not yet disconnected.
--   EC-SAD-04-6  the export: actor self (creator), provider or INFLUX (system, agent, admin), the
--                metadata of a history line never served (job ids); platform_extras served (aggregated
--                figures of the account, 03 §5).
--   EC-SAD-04-7  T1-R (profiles-creator-identity) accepts the door as the guarded reveal of the four
--                relations its rule reads (creator_audience_ages, _countries, _genders and
--                creator_social_accounts): the door names social.shareable_line_audience and no
--                creator_audience_ table, the rule is a static definer of influx_audience_definer.
--   EC-SAD-04-8  L2D-D14 (profiles-creator-privacy) expects creator_profile.social: its fixture shares
--                the line's audience (D116 reprise), three consents and three events exported.
--
-- ROLLBACK: recreate privacy.export_document as in 0425 §5.1 and privacy.execute_request as in 0411 §4
-- (as influx_privacy_definer); drop function matching.read_revealed_audience(uuid); revoke USAGE on
-- social and SELECT (id) on profiles.creator_social_accounts from influx_intro_owner; revoke the grants
-- and drop the policies of section 1; nothing is stored.
-- =============================================================================

-- 1. What influx_privacy_definer reads and writes on social (modele §6; 04 RG-CONF21, RG-CONF22) ------
-- identity.accounts (id, status) read since 0137: each write policy names an account already deleted

grant usage on schema social to influx_privacy_definer;

-- 1.1 The connections: read for the export and the erasure; pseudonymised and disconnected for an
-- erased account (the anti-hijack index of 0413 released)
grant select (id, account_id, network_code, external_account_id, external_handle,
              external_display_name, external_profile_url, external_account_type, status,
              granted_scopes, connected_at, last_verified_at, last_synced_at, disconnected_at,
              disconnect_reason),
      update (external_account_id, external_handle, external_display_name, external_profile_url,
              status, disconnected_at, disconnect_reason, next_sync_at)
   on social.connections to influx_privacy_definer;

drop policy if exists connections_privacy_definer_select on social.connections;
create policy connections_privacy_definer_select
  on social.connections
  for select to influx_privacy_definer
  using (true);

drop policy if exists connections_privacy_definer_erase on social.connections;
create policy connections_privacy_definer_erase
  on social.connections
  for update to influx_privacy_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = connections.account_id and a.status = 'deleted'))
  with check (status = 'disconnected'
              and external_account_id = 'deleted:' || id::text
              and external_handle is null
              and external_display_name is null
              and external_profile_url is null
              and next_sync_at is null
              and disconnect_reason = 'account_erased'
              and exists (select 1 from identity.accounts a
                           where a.id = connections.account_id and a.status = 'deleted'));

-- 1.2 The history of the connections: read for the export; one line disconnected by the erasure
grant select (id, account_id, network_code, event_kind, actor_type, reason_code, occurred_at),
      insert (connection_id, account_id, network_code, event_kind, actor_type, reason_code, metadata)
   on social.connection_history to influx_privacy_definer;

drop policy if exists connection_history_privacy_definer_select on social.connection_history;
create policy connection_history_privacy_definer_select
  on social.connection_history
  for select to influx_privacy_definer
  using (true);

drop policy if exists connection_history_privacy_definer_insert on social.connection_history;
create policy connection_history_privacy_definer_insert
  on social.connection_history
  for insert to influx_privacy_definer
  with check (event_kind = 'disconnected'
              and actor_type = 'system'
              and actor_account_id is null
              and reason_code = 'account_erased'
              and exists (select 1 from identity.accounts a
                           where a.id = connection_history.account_id and a.status = 'deleted'));

-- 1.3 The audience sharing consents: read for the export; turned false for an erased account
grant select (social_account_id, account_id, dimension, is_shared_with_brands, includes_official_api,
              label_version, updated_at),
      update (is_shared_with_brands, includes_official_api, last_event_id)
   on social.audience_sharing_consents to influx_privacy_definer;

drop policy if exists audience_sharing_consents_privacy_definer_select
  on social.audience_sharing_consents;
create policy audience_sharing_consents_privacy_definer_select
  on social.audience_sharing_consents
  for select to influx_privacy_definer
  using (true);

drop policy if exists audience_sharing_consents_privacy_definer_erase
  on social.audience_sharing_consents;
create policy audience_sharing_consents_privacy_definer_erase
  on social.audience_sharing_consents
  for update to influx_privacy_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = audience_sharing_consents.account_id and a.status = 'deleted'))
  with check (not is_shared_with_brands
              and not includes_official_api
              and exists (select 1 from identity.accounts a
                           where a.id = audience_sharing_consents.account_id
                             and a.status = 'deleted'));

-- 1.4 Their log (append-only, RG-CONF20): read for the export, never its request id; one erasure
-- event per consent turned false, kept afterwards (pseudonymous, the identity.consent_events pattern)
grant select (id, account_id, social_account_id, network_code, dimension, is_shared_with_brands,
              includes_official_api, source, label_version, occurred_at),
      insert (account_id, social_account_id, network_code, dimension, is_shared_with_brands,
              includes_official_api, source)
   on social.audience_sharing_consent_events to influx_privacy_definer;

drop policy if exists audience_sharing_consent_events_privacy_definer_select
  on social.audience_sharing_consent_events;
create policy audience_sharing_consent_events_privacy_definer_select
  on social.audience_sharing_consent_events
  for select to influx_privacy_definer
  using (true);

drop policy if exists audience_sharing_consent_events_privacy_definer_insert
  on social.audience_sharing_consent_events;
create policy audience_sharing_consent_events_privacy_definer_insert
  on social.audience_sharing_consent_events
  for insert to influx_privacy_definer
  with check (source = 'erasure'
              and not is_shared_with_brands
              and not includes_official_api
              and label_version is null
              and request_id is null
              and exists (select 1 from identity.accounts a
                           where a.id = audience_sharing_consent_events.account_id
                             and a.status = 'deleted'));

-- 1.5 The jobs (never exported): read and written for an erased account only; its pending jobs but
-- revocation_cleanup cancelled, one revocation_cleanup per connection (0422 pattern, EC-SAD-04-4)
grant select (id, account_id, connection_id, job_kind, status, idempotency_key),
      insert (connection_id, account_id, network_code, job_kind, priority, status, idempotency_key),
      update (status, finished_at)
   on social.sync_jobs to influx_privacy_definer;

drop policy if exists sync_jobs_privacy_definer_select on social.sync_jobs;
create policy sync_jobs_privacy_definer_select
  on social.sync_jobs
  for select to influx_privacy_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = sync_jobs.account_id and a.status = 'deleted'));

drop policy if exists sync_jobs_privacy_definer_insert on social.sync_jobs;
create policy sync_jobs_privacy_definer_insert
  on social.sync_jobs
  for insert to influx_privacy_definer
  with check (job_kind = 'revocation_cleanup'
              and status = 'pending'
              and priority = 0
              and idempotency_key = 'revocation_cleanup:' || connection_id::text
              and exists (select 1 from identity.accounts a
                           where a.id = sync_jobs.account_id and a.status = 'deleted'));

drop policy if exists sync_jobs_privacy_definer_erase on social.sync_jobs;
create policy sync_jobs_privacy_definer_erase
  on social.sync_jobs
  for update to influx_privacy_definer
  using (status = 'pending'
         and job_kind <> 'revocation_cleanup'
         and exists (select 1 from identity.accounts a
                      where a.id = sync_jobs.account_id and a.status = 'deleted'))
  with check (status = 'cancelled'
              and finished_at is not null
              and job_kind <> 'revocation_cleanup'
              and exists (select 1 from identity.accounts a
                           where a.id = sync_jobs.account_id and a.status = 'deleted'));

-- 1.6 The aggregated snapshots: read for the export; deleted for an erased account (RG-CONF22)
grant select (id, account_id, network_code, provenance, collected_at, period_start_date,
              period_end_date, is_instantaneous, followers_count, followers_availability,
              followers_is_rounded, total_views, total_content_count, posts_last_30_days,
              avg_comments_last_12, period_views, period_reach, period_impressions, period_likes,
              period_comments, period_shares, period_saves, avg_view_duration_sec,
              avg_view_percentage_bp, metric_availability, platform_extras),
      delete
   on social.account_snapshots to influx_privacy_definer;

drop policy if exists account_snapshots_privacy_definer_select on social.account_snapshots;
create policy account_snapshots_privacy_definer_select
  on social.account_snapshots
  for select to influx_privacy_definer
  using (true);

drop policy if exists account_snapshots_privacy_definer_delete on social.account_snapshots;
create policy account_snapshots_privacy_definer_delete
  on social.account_snapshots
  for delete to influx_privacy_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = account_snapshots.account_id and a.status = 'deleted'));

grant select (id, account_id, network_code, dimension, provenance, availability, window_start_date,
              window_end_date, distribution, collected_at),
      delete
   on social.audience_demographics_snapshots to influx_privacy_definer;

drop policy if exists audience_demographics_snapshots_privacy_definer_select
  on social.audience_demographics_snapshots;
create policy audience_demographics_snapshots_privacy_definer_select
  on social.audience_demographics_snapshots
  for select to influx_privacy_definer
  using (true);

drop policy if exists audience_demographics_snapshots_privacy_definer_delete
  on social.audience_demographics_snapshots;
create policy audience_demographics_snapshots_privacy_definer_delete
  on social.audience_demographics_snapshots
  for delete to influx_privacy_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = audience_demographics_snapshots.account_id
                    and a.status = 'deleted'));

-- 1.7 The contents (never exported, EC-SAD-01-1): deleted for an erased account, their metric
-- snapshots by the cascade of 0414 (no right on social.content_metric_snapshots)
grant select (account_id), delete on social.content_items to influx_privacy_definer;

drop policy if exists content_items_privacy_definer_select on social.content_items;
create policy content_items_privacy_definer_select
  on social.content_items
  for select to influx_privacy_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = content_items.account_id and a.status = 'deleted'));

drop policy if exists content_items_privacy_definer_delete on social.content_items;
create policy content_items_privacy_definer_delete
  on social.content_items
  for delete to influx_privacy_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = content_items.account_id and a.status = 'deleted'));

-- 2. The revealed audience (modele §4, Couche I) -------------------------------------------------------

-- 2.1 what influx_intro_owner gains: USAGE on social (the rule of 0457, which it executes since 0457;
-- no table right there) and the key of a network line, under its reveal policy of 0427 (EC-SAD-04-1)
grant usage on schema social to influx_intro_owner;
grant select (id) on profiles.creator_social_accounts to influx_intro_owner;

-- 2.2 the door, created as its owner
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

create or replace function matching.read_revealed_audience(p_introduction_id uuid)
returns table (
  introduction_id  uuid,
  network_code     text,
  handle           text,
  dimension        text,
  code             text,
  share_bp         integer,
  share_percent    integer,
  source           text,
  measured_at      timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
  v_intro    record;
begin
  -- a brand session holding its role (03 C(18)); one answer for everything refused
  if v_account is null or v_role is distinct from 'advertiser'::identity.account_role
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  -- the brand of an introduction revealed (unknown, foreign, not yet revealed: the same refusal); the
  -- reveal policy of 0427 judges the reveal again, line by line
  select i.id, i.creator_account_id
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     and i.identity_revealed_at is not null
     and i.advertiser_account_id = v_account;
  if not found then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  -- the shared dimensions of each network line of the creator, exact, read at every call (a
  -- withdrawn consent is gone at the next read, RG-CONF13); the rule of 0457 picks the source of each
  -- dimension; an erased creator: no row (EC-L4D-02-2)
  return query
    select v_intro.id, s.network_code, s.handle, r.dimension, r.code, r.share_bp, r.share_percent,
           r.source, r.measured_at
      from profiles.creator_social_accounts s
      join identity.accounts a on a.id = s.account_id and a.status <> 'deleted'
     cross join lateral social.shareable_line_audience(s.id) r
     where s.account_id = v_intro.creator_account_id
     order by s.is_primary desc, s.network_code, s.created_at, r.dimension, r.slot, r.code;
end
$$;

comment on function matching.read_revealed_audience(uuid) is
  'SAD-04 (jalons/sad/modele.md §4, Couche I; 13 RG76, RG77; 04 RG-CONF13; D46): for the brand of a '
  'revealed introduction, the exact shares of the dimensions the creator shares, line by line, through '
  'social.shareable_line_audience (0457): network, handle, dimension, code, share_bp (API), '
  'share_percent (declared), source, date; never an e-mail nor a telephone; read at every call; an '
  'erased creator gives no row. 42501 introduction_forbidden for another role, an unknown, foreign or '
  'not yet revealed introduction. SECURITY DEFINER owned by influx_intro_owner, empty search_path; '
  'EXECUTE for influx_advertiser only.';

revoke all on function matching.read_revealed_audience(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.read_revealed_audience(uuid) to influx_advertiser;

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 3. The export and the erasure, by their owner (0425 §5, 0411 §3) -----------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_privacy_definer', current_user);
end
$$;
grant create on schema privacy to influx_privacy_definer;
set role influx_privacy_definer;

-- 3.1 The export (0137 ... 0411, 0412, 0425): unchanged but creator_profile.social (0458)
create or replace function privacy.export_document(
  p_account_id  uuid,
  p_addresses   text[],
  p_notice      jsonb
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_account   jsonb;
  v_language  text;
  v_zone      text;
  v_data      jsonb;
begin
  -- Compte (runbook §4): the account, its role, the referent agent's first name only
  select pg_catalog.jsonb_build_object(
           'id', a.id,
           'role', r.role,
           'email', a.email,
           'email_verified_at', privacy.iso_utc(a.email_verified_at),
           'email_status', a.email_status,
           'email_undeliverable_at', privacy.iso_utc(a.email_undeliverable_at),
           'country_code', a.country_code,
           'preferred_language', a.preferred_language,
           'time_zone', a.timezone,
           'display_name', a.display_name,
           'status', a.status,
           'adult_attested', a.is_adult_attested,
           'adult_attested_at', privacy.iso_utc(a.adult_attested_at),
           'declared_status', a.declared_status,
           'signup_source', pg_catalog.jsonb_build_object(
              'utm_source', a.signup_utm_source,
              'utm_medium', a.signup_utm_medium,
              'utm_campaign', a.signup_utm_campaign,
              'referrer_domain', a.signup_referrer_domain,
              'heard_from', a.signup_heard_from,
              'via_invitation', a.signup_invitation_id is not null),
           'created_at', privacy.iso_utc(a.created_at),
           'last_seen_at', privacy.iso_utc(a.last_seen_at),
           'role_granted_at', privacy.iso_utc(r.granted_at),
           'referent_first_name', p.first_name),
         a.preferred_language::text,
         a.timezone
    into v_account, v_language, v_zone
    from identity.accounts a
    left join identity.account_roles r on r.account_id = a.id
    left join identity.agent_profiles p on p.account_id = a.owner_agent_id
   where a.id = p_account_id;
  if not found then
    raise exception 'unknown account' using errcode = 'no_data_found';
  end if;

  v_data := pg_catalog.jsonb_build_object(
    'account', v_account,

    -- Profil de marque (0202): the profile of an advertiser as entered, its lists in the order
    -- chosen, its contact person (first name and coordinates); codes of the closed lists, as stored
    'advertiser_profile', (
      select pg_catalog.jsonb_build_object(
               'legal_name', p.legal_name,
               'tagline', p.tagline,
               'status', p.status,
               'primary_sector', p.primary_sector_code,
               'secondary_sectors', coalesce((
                  select pg_catalog.jsonb_agg(s.sector_code order by s.slot)
                    from profiles.advertiser_secondary_sectors s
                   where s.account_id = p.account_id), '[]'::jsonb),
               'company_size', p.company_size_band,
               'target_markets', coalesce((
                  select pg_catalog.jsonb_agg(m.country_code order by m.slot)
                    from profiles.advertiser_target_markets m
                   where m.account_id = p.account_id), '[]'::jsonb),
               'working_languages', coalesce((
                  select pg_catalog.jsonb_agg(w.language_code order by w.language_code)
                    from profiles.advertiser_working_languages w
                   where w.account_id = p.account_id), '[]'::jsonb),
               'website_domain', p.website_domain,
               'presentation', p.presentation,
               'topics', coalesce((
                  select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                    from profiles.advertiser_topics t
                   where t.account_id = p.account_id), '[]'::jsonb),
               'networks', coalesce((
                  select pg_catalog.jsonb_agg(n.network_code order by n.network_code)
                    from profiles.advertiser_networks n
                   where n.account_id = p.account_id), '[]'::jsonb),
               'formats', coalesce((
                  select pg_catalog.jsonb_agg(f.format_code order by f.format_code)
                    from profiles.advertiser_formats f
                   where f.account_id = p.account_id), '[]'::jsonb),
               'audience_countries', coalesce((
                  select pg_catalog.jsonb_agg(c.country_code order by c.slot)
                    from profiles.advertiser_audience_countries c
                   where c.account_id = p.account_id), '[]'::jsonb),
               'usage_rights', coalesce((
                  select pg_catalog.jsonb_agg(u.usage_right_code order by u.usage_right_code)
                    from profiles.advertiser_usage_rights u
                   where u.account_id = p.account_id), '[]'::jsonb),
               'exclusivity', p.exclusivity_band,
               'collaboration_rhythm', p.collaboration_rhythm,
               'offers_non_monetary', p.offers_non_monetary,
               'contact_role', p.contact_role,
               'contact', (
                  select pg_catalog.jsonb_build_object(
                           'first_name', d.contact_first_name, 'email', d.contact_email,
                           'phone', d.contact_phone, 'page_url', d.contact_url,
                           'updated_at', privacy.iso_utc(d.updated_at))
                    from profiles.advertiser_contact_details d
                   where d.account_id = p.account_id),
               'completeness_percent', p.completeness_percent,
               -- 0204 (stockage.md §7): the metadata of each logo file, never its bytes nor its key
               'logo_files', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'state', l.state, 'byte_size', l.byte_size, 'width', l.width,
                           'height', l.height, 'created_at', privacy.iso_utc(l.created_at),
                           'activated_at', privacy.iso_utc(l.activated_at))
                         order by l.created_at, l.id)
                    from profiles.brand_logo_objects l
                   where l.account_id = p.account_id), '[]'::jsonb),
               -- 0207 (file.md A1): each examination of the profile, never the internal comment,
               -- an agent nor the lock
               'review_entries', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', e.kind, 'state', e.state,
                           'created_at', privacy.iso_utc(e.created_at),
                           'decided_at', privacy.iso_utc(e.decided_at),
                           'rejection_reason', e.rejection_reason_code,
                           'member_message', e.member_message,
                           'closed_at', privacy.iso_utc(e.closed_at))
                         order by e.created_at, e.id)
                    from profiles.advertiser_review_entries e
                   where e.account_id = p.account_id), '[]'::jsonb),
               -- 0207 (04 §5.2): each value submitted for a moderated field
               'field_revisions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'field', r.field_code, 'row_key', r.row_key,
                           'proposed_value', r.proposed_value, 'status', r.status,
                           'submitted_at', privacy.iso_utc(r.submitted_at),
                           'closed_at', privacy.iso_utc(r.closed_at))
                         order by r.submitted_at, r.field_code, r.row_key)
                    from profiles.profile_field_revisions r
                   where r.account_id = p.account_id), '[]'::jsonb),
               -- 0226 (06 RG46 to RG52; fiche invariant 16): the internal block as entered, each
               -- brand request (status, dates, reason, message to the brand) and each brand badge
               -- (state, date, source, expiry, withdrawal); never a code, the domain observed, the
               -- registry consulted, an agent, the lock nor the internal comment; 0235: the origin
               -- of each request (D83: member or agent, the agent's reason; never the agent nor his
               -- comment) and the message of a withdrawal on the badge it withdrew
               'verification', pg_catalog.jsonb_build_object(
                  'internal_details', (
                     select pg_catalog.jsonb_build_object(
                              'legal_name', d.legal_name,
                              'registration_country_code', d.registration_country_code,
                              'registration_number', d.registration_number,
                              'created_at', privacy.iso_utc(d.created_at),
                              'updated_at', privacy.iso_utc(d.updated_at))
                       from profiles.advertiser_internal_details d
                      where d.account_id = p.account_id),
                  'requests', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'level', r.level, 'status', r.status,
                              'created_at', privacy.iso_utc(r.created_at),
                              'submitted_at', privacy.iso_utc(r.submitted_at),
                              'decided_at', privacy.iso_utc(r.decided_at),
                              'rejection_reason', r.rejection_reason_code,
                              'member_message', r.member_message,
                              'cancelled_at', privacy.iso_utc(r.cancelled_at),
                              'closed_at', privacy.iso_utc(r.closed_at),
                              'opened_by', r.opened_by,
                              'opening_reason', r.opening_reason_code)
                            order by r.created_at, r.id)
                       from verification.verification_requests r
                      where r.account_id = p.account_id and r.population = 'brand'), '[]'::jsonb),
                  'badges', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'level', b.level, 'state', b.state,
                              'granted_at', privacy.iso_utc(b.granted_at),
                              'source', b.evidence_source,
                              'expires_at', privacy.iso_utc(b.expires_at),
                              'revoked_at', privacy.iso_utc(b.revoked_at),
                              'revocation_reason', b.revocation_reason_code,
                              'revocation_message', (
                                 select q.member_message
                                   from verification.badge_revocation_requests q
                                  where q.dual_control_request_id = b.revocation_request_id
                                    and q.badge_id = b.id and q.executed_at is not null))
                            order by b.granted_at, b.id)
                       from verification.badges b
                      where b.account_id = p.account_id and b.level = 'brand_verified'),
                     '[]'::jsonb)),
               -- 0306 (l3b/modele.md §7; fiche invariant 10): each campaign as the brand entered it
               -- (its internal reference, total budget and budget band included), its state, its
               -- dates, its lists in their order and its declaration of RG85 (instant, locale, hex
               -- hash); never its id, the author of the declaration (the account itself), the
               -- suspended exact range nor erased_at; 0310 (l3c/modele.md §9; EC-L3C-05-1, -2): its
               -- cycle (first publication, pause and its origin, closure), each examination of queue 7
               -- (state, dates, reason, message to the brand), each snapshot (version, instant,
               -- payload, hex hash) and each intervention of INFLUX (kind, field, old and new value,
               -- reason, instant); never an agent, the commercial owner, a lock, a deadline, the first
               -- review, the duplicate alert nor an internal comment; 0340 (D99, EC-RUG-fix-7-7): its
               -- photos (place, state, size, sides, dates), never their key, checksum nor id
               'campaigns', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'status', c.status,
                           'title', c.title,
                           'campaign_type', c.campaign_type_code,
                           'public_summary', c.public_summary,
                           'brief', c.brief,
                           'internal_reference', c.internal_reference,
                           'product_description', c.product_description,
                           'sector', c.sector_code,
                           'restrictions', c.restrictions,
                           'product_is_sent', c.product_is_sent,
                           'product_value_band', c.product_value_band_code,
                           'creator_keeps_product', c.creator_keeps_product,
                           'shipping_costs_borne_by', c.shipping_costs_borne_by,
                           'key_messages', coalesce((
                              select pg_catalog.jsonb_agg(k.body order by k.position)
                                from campaigns.campaign_key_messages k
                               where k.campaign_id = c.id), '[]'::jsonb),
                           'deliverables', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'network', d.network_code, 'format', d.format_code,
                                       'quantity', d.quantity)
                                     order by d.slot)
                                from campaigns.campaign_deliverables d
                               where d.campaign_id = c.id), '[]'::jsonb),
                           'usage_rights', c.usage_rights_code,
                           'usage_rights_duration', c.usage_rights_duration_band,
                           'usage_rights_territory_scope', c.usage_rights_territory_scope,
                           'usage_territories', coalesce((
                              select pg_catalog.jsonb_agg(u.country_code order by u.slot)
                                from campaigns.campaign_usage_territories u
                               where u.campaign_id = c.id), '[]'::jsonb),
                           'exclusivity', c.exclusivity_band,
                           'content_review_delay', c.content_review_delay,
                           'audience_gender', c.audience_gender_code,
                           'audience_countries', coalesce((
                              select pg_catalog.jsonb_agg(a.country_code order by a.slot)
                                from campaigns.campaign_audience_countries a
                               where a.campaign_id = c.id), '[]'::jsonb),
                           'audience_languages', coalesce((
                              select pg_catalog.jsonb_agg(l.language_code order by l.language_code)
                                from campaigns.campaign_audience_languages l
                               where l.campaign_id = c.id), '[]'::jsonb),
                           'audience_bands', coalesce((
                              select pg_catalog.jsonb_agg(b.audience_band_code
                                                          order by b.audience_band_code)
                                from campaigns.campaign_audience_bands b
                               where b.campaign_id = c.id), '[]'::jsonb),
                           'audience_age_bands', coalesce((
                              select pg_catalog.jsonb_agg(g.age_band_code order by g.age_band_code)
                                from campaigns.campaign_audience_age_bands g
                               where g.campaign_id = c.id), '[]'::jsonb),
                           'topics', coalesce((
                              select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                                from campaigns.campaign_topics t
                               where t.campaign_id = c.id), '[]'::jsonb),
                           'currency', c.currency,
                           'remuneration_kind', c.remuneration_kind,
                           'budget_band', c.per_creator_budget_band_code,
                           'creators_wanted', c.creators_wanted,
                           'total_budget_minor', c.total_budget_minor,
                           'applications_close_on', c.applications_close_on,
                           'content_due_on', c.content_due_on,
                           'starts_on', c.starts_on,
                           'ends_on', c.ends_on,
                           'max_applications', c.max_applications,
                           'requested_items', coalesce((
                              select pg_catalog.jsonb_agg(r.item_code order by r.slot)
                                from campaigns.campaign_requested_items r
                               where r.campaign_id = c.id), '[]'::jsonb),
                           'authorizations_declaration',
                              case when c.authorizations_declared_at is not null then
                                pg_catalog.jsonb_build_object(
                                  'declared_at', privacy.iso_utc(c.authorizations_declared_at),
                                  'locale', c.authorizations_declaration_locale,
                                  'sha256', pg_catalog.encode(c.authorizations_declaration_hash,
                                                              'hex'))
                              end,
                           'submitted_at', privacy.iso_utc(c.submitted_at),
                           'first_published_at', privacy.iso_utc(c.first_published_at),
                           'paused_at', privacy.iso_utc(c.paused_at),
                           'pause_origin', c.pause_origin,
                           'closed_at', privacy.iso_utc(c.closed_at),
                           'reviews', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'state', e.state,
                                       'created_at', privacy.iso_utc(e.created_at),
                                       'decided_at', privacy.iso_utc(e.decided_at),
                                       'rejection_reason', e.rejection_reason_code,
                                       'member_message', e.member_message,
                                       'closed_at', privacy.iso_utc(e.closed_at))
                                     order by e.created_at, e.id)
                                from campaigns.campaign_review_entries e
                               where e.campaign_id = c.id
                                 and e.advertiser_account_id = c.advertiser_account_id),
                              '[]'::jsonb),
                           'snapshots', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'version', s.version,
                                       'published_at', privacy.iso_utc(s.published_at),
                                       'content', s.payload,
                                       'sha256', pg_catalog.encode(s.content_hash, 'hex'))
                                     order by s.version)
                                from campaigns.campaign_published_snapshots s
                               where s.campaign_id = c.id), '[]'::jsonb),
                           'interventions', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'kind', i.kind,
                                       'field', i.field_code,
                                       'old_value', i.old_value,
                                       'new_value', i.new_value,
                                       'reason', i.reason_code,
                                       'created_at', privacy.iso_utc(i.created_at))
                                     order by i.created_at, i.id)
                                from campaigns.agent_interventions i
                               where i.campaign_id = c.id
                                 and i.advertiser_account_id = c.advertiser_account_id),
                              '[]'::jsonb),
                           'created_at', privacy.iso_utc(c.created_at),
                           'updated_at', privacy.iso_utc(c.updated_at))
                         || pg_catalog.jsonb_build_object(
                              'photos', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'position', ph.position,
                                          'state', ph.state,
                                          'byte_size', ph.byte_size,
                                          'width', ph.width, 'height', ph.height,
                                          'created_at', privacy.iso_utc(ph.created_at),
                                          'stored_at', privacy.iso_utc(ph.stored_at),
                                          'withdrawn_at', privacy.iso_utc(ph.withdrawn_at),
                                          'purged_at', privacy.iso_utc(ph.purged_at))
                                        order by ph.created_at, ph.id)
                                   from campaigns.campaign_photos ph
                                  where ph.campaign_id = c.id
                                    and ph.advertiser_account_id = c.advertiser_account_id),
                                 '[]'::jsonb))
                         order by c.created_at, c.id)
                    from campaigns.campaigns c
                   where c.advertiser_account_id = p.account_id), '[]'::jsonb),
               -- 0318 (l3e/modele.md §9; EC-L3E-05-1, -2): each search of creators (instant,
               -- filters, sort, page, outcome, the band of its count served above k or NULL, the k
               -- block, the title of its campaign); never the exact count, an impression, a reason,
               -- an exposure, a creator served nor the id of a line
               'creator_searches', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'searched_at', privacy.iso_utc(q.created_at),
                           'filters', q.filters,
                           'sort', q.sort_code,
                           'page', q.page_reached,
                           'outcome', q.outcome,
                           'count_band',
                              case when q.outcome = 'served' and not q.blocked_by_k_anonymity
                                   then search.result_count_band(q.result_count) end,
                           'blocked_by_k_anonymity', q.blocked_by_k_anonymity,
                           'campaign_title', (
                              select c.title from campaigns.campaigns c
                               where c.id = q.campaign_id
                                 and c.advertiser_account_id = q.account_id))
                         order by q.created_at, q.id)
                    from search.search_queries q
                   where q.account_id = p.account_id), '[]'::jsonb),
               -- 0318 (modele §9; EC-L3E-05-1, -4): each shortlist (name, title of its campaign,
               -- date) and its creators by alias (date, note): the only aliases this export carries
               'shortlists', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'name', s.name,
                           'campaign_title', (
                              select c.title from campaigns.campaigns c
                               where c.id = s.campaign_id
                                 and c.advertiser_account_id = s.advertiser_account_id),
                           'created_at', privacy.iso_utc(s.created_at),
                           'creators', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'alias', v.alias,
                                       'added_at', privacy.iso_utc(i.added_at),
                                       'note', i.note)
                                     order by i.added_at, i.creator_account_id)
                                from search.shortlist_items i
                                join profiles.creator_public_profiles v
                                  on v.account_id = i.creator_account_id
                               where i.shortlist_id = s.id), '[]'::jsonb))
                         order by s.created_at, s.id)
                    from search.shortlists s
                   where s.advertiser_account_id = p.account_id), '[]'::jsonb),
               -- 0325 (l3f/modele.md §6; 10 RG61, CA39; EC-L3F-05-5): each request for a selection
               -- by the INFLUX team (instant, filters, title of its campaign, language, message,
               -- state); never its id, its deadline nor an agent. 0338 (RUD-08, RU-22; EC-RUD-08-2):
               -- a request with a joined shortlist adds the number of its joined creators, never one
               'selection_requests', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'requested_at', privacy.iso_utc(r.created_at),
                           'filters', r.filters,
                           'campaign_title', (
                              select c.title from campaigns.campaigns c
                               where c.id = r.campaign_id
                                 and c.advertiser_account_id = r.advertiser_account_id),
                           'language', r.language,
                           'message', r.message,
                           'state', r.state)
                         || case when r.selection_joined
                                 then pg_catalog.jsonb_build_object(
                                        'joined_creators', (
                                           select (pg_catalog.count(*))::integer
                                             from search.selection_request_creators j
                                            where j.request_id = r.id))
                                 else '{}'::jsonb end
                         order by r.created_at, r.id)
                    from search.selection_requests r
                   where r.advertiser_account_id = p.account_id), '[]'::jsonb),
               -- 0318 (modele §9; 10 RG30): the blocks the brand posed (the creator's alias,
               -- reason, comment, dates); never a block posed against it nor by INFLUX
               'blocks', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'creator_alias', v.alias,
                           'reason', b.reason_code,
                           'comment', b.comment,
                           'created_at', privacy.iso_utc(b.created_at),
                           'lifted_at', privacy.iso_utc(b.lifted_at))
                         order by b.created_at, b.id)
                    from matching.party_blocks b
                    left join profiles.creator_public_profiles v
                      on v.account_id = b.creator_account_id
                   where b.advertiser_account_id = p.account_id
                     and b.blocked_by_side = 'advertiser'), '[]'::jsonb),
               'created_at', privacy.iso_utc(p.created_at),
               'updated_at', privacy.iso_utc(p.updated_at))
             -- 0411 (modele §11, §3): its introductions as it reads them (the projection, its own
             -- submission included), its conversations and the messages of ITS channels (common,
             -- advertiser_private); never the other party's acceptance, refusal B, comment or account,
             -- never a request it never saw, never the sender's account nor the system parameters
             -- (only when it has one of them: the export of a member without any stays identical,
             -- EC-L4A-11-1)
             || (select case when (select pg_catalog.bool_and(k.value = '[]'::jsonb)
                                     from pg_catalog.jsonb_each(o.v) k) then '{}'::jsonb else o.v end
                   from (select pg_catalog.jsonb_build_object(
               'introductions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'reference', i.reference,
                           'origin', i.origin,
                           'campaign_id', i.campaign_id,
                           'state', i.state,
                           'reason', i.reason_code,
                           'submitted_at', privacy.iso_utc(i.submitted_at),
                           'accepted_at', privacy.iso_utc(i.accepted_at),
                           'acceptance_current', i.acceptance_current,
                           'declined_at', privacy.iso_utc(i.declined_at),
                           'opened_at', privacy.iso_utc(i.opened_at),
                           'own_submission', i.own_submission)
                         order by i.submitted_at, i.opened_at, i.introduction_id)
                    from matching.introductions_of(p.account_id, 'advertiser', null) i),
                  '[]'::jsonb),
               'conversations', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', c.kind,
                           'reference', (select i.reference
                                           from matching.introductions_of(p.account_id, 'advertiser',
                                                                          c.introduction_id) i
                                          where c.introduction_id is not null),
                           'subject', c.subject,
                           'state', c.state,
                           'opened_at', privacy.iso_utc(c.opened_at),
                           'paused_at', privacy.iso_utc(c.paused_at),
                           'closed_at', privacy.iso_utc(c.closed_at),
                           'reopened_at', privacy.iso_utc(c.reopened_at),
                           'archived_at', privacy.iso_utc(c.archived_at),
                           'messages', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'channel', m.channel,
                                       'kind', m.kind,
                                       'sender_role', m.sender_role,
                                       'body', m.body,
                                       'system_event_code', m.system_event_code,
                                       'created_at', privacy.iso_utc(m.created_at))
                                     order by m.created_at, m.id)
                                from messaging.messages m
                               where m.conversation_id = c.id
                                 and m.channel in ('common', 'advertiser_private')), '[]'::jsonb))
                         order by c.opened_at, c.id)
                    from messaging.conversations c
                   where exists (select 1 from messaging.conversation_participants cp
                                  where cp.conversation_id = c.id
                                    and cp.account_id = p.account_id
                                    and cp.participant_role = 'advertiser')), '[]'::jsonb)) as v) o)
        from profiles.advertiser_profiles p
       where p.account_id = p_account_id),

    -- Profil créateur (0216 to 0218, L2D; 0219): the storefront as entered and derived, its lists
    -- in the order chosen, its identity (layer N), its network lines with their exact figures,
    -- their bands and their exact audience, the refused sectors and the history of the metrics
    -- (art. 15: the creator receives what concerns him); never public_ref nor the id of a line or
    -- of a history row (EC-L2D-06-1); an agent author of a history row shown as INFLUX
    'creator_profile', (
      select pg_catalog.jsonb_build_object(
               'alias', p.alias,
               'status', p.status,
               'is_searchable', p.is_searchable,
               'published_at', privacy.iso_utc(p.published_at),
               'headline', p.headline,
               'bio', p.bio,
               'primary_topic', p.primary_topic_code,
               'secondary_topics', coalesce((
                  select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                    from profiles.creator_topics t
                   where t.account_id = p.account_id), '[]'::jsonb),
               'publication_languages', coalesce((
                  select pg_catalog.jsonb_agg(l.language_code order by l.slot)
                    from profiles.creator_publication_languages l
                   where l.account_id = p.account_id), '[]'::jsonb),
               'tones', coalesce((
                  select pg_catalog.jsonb_agg(t.tone_code order by t.slot)
                    from profiles.creator_tones t
                   where t.account_id = p.account_id), '[]'::jsonb),
               'formats', coalesce((
                  select pg_catalog.jsonb_agg(f.format_code order by f.format_code)
                    from profiles.creator_formats f
                   where f.account_id = p.account_id), '[]'::jsonb),
               'usage_rights', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'usage_right', u.usage_right_code, 'inclusion', u.inclusion)
                         order by u.usage_right_code)
                    from profiles.creator_usage_rights u
                   where u.account_id = p.account_id), '[]'::jsonb),
               'residence_country', p.residence_country_code,
               'residence_region', p.residence_region_code,
               'travel_scope', p.travel_scope,
               'collaboration_experience', p.collaboration_experience_band,
               'delivery_lead', p.delivery_lead_band,
               'max_exclusivity', p.max_exclusivity_band,
               'accepts_non_monetary', p.accepts_non_monetary,
               'availability', p.availability_band,
               'availability_declared_at', privacy.iso_utc(p.availability_declared_at),
               'main_audience_country', p.main_audience_country,
               'main_audience_share_band', p.main_audience_share_band,
               'audience_gender_band', p.audience_gender_band,
               'audience_share_bands', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'dimension', a.dimension, 'bucket', a.bucket,
                           'share_band', a.share_band)
                         order by a.dimension, a.bucket)
                    from profiles.creator_public_audience a
                   where a.account_id = p.account_id), '[]'::jsonb),
               'identity', (
                  select pg_catalog.jsonb_build_object(
                           'legal_first_name', i.legal_first_name,
                           'legal_last_name', i.legal_last_name,
                           'contact_email', i.contact_email, 'contact_phone', i.contact_phone,
                           'address_line', i.address_line, 'postal_code', i.postal_code,
                           'city', i.city, 'country_code', i.country_code,
                           'completeness_percent', i.completeness_percent,
                           'updated_at', privacy.iso_utc(i.updated_at))
                    from profiles.creator_identities i
                   where i.account_id = p.account_id),
               'refused_sectors', coalesce((
                  select pg_catalog.jsonb_agg(r.sector_code order by r.sector_code)
                    from profiles.creator_refused_sectors r
                   where r.account_id = p.account_id), '[]'::jsonb),
               'networks', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network', s.network_code,
                           'is_primary', s.is_primary,
                           'handle', s.handle,
                           'pseudonym', s.pseudonym,
                           'profile_url', s.profile_url,
                           'followers_count', s.followers_count,
                           'posts_last_30_days', s.posts_last_30_days,
                           'avg_comments_per_post', s.avg_comments_per_post,
                           'avg_reach_per_post', s.avg_reach_per_post,
                           'engagement_rate_bp', s.engagement_rate_bp,
                           'figures_source', s.figures_source,
                           'figures_measured_at', privacy.iso_utc(s.figures_measured_at),
                           'bands', (
                              select pg_catalog.jsonb_build_object(
                                       'audience', n.audience_band, 'reach', n.reach_band,
                                       'publication_frequency', n.publication_frequency_code,
                                       'comments', n.comment_band,
                                       'engagement', n.engagement_band,
                                       'main_audience_country', n.main_audience_country,
                                       'main_audience_share_band', n.main_audience_share_band,
                                       'audience_gender_band', n.audience_gender_band,
                                       'audience_bands', n.audience_bands)
                                from profiles.creator_public_networks n
                               where n.social_account_id = s.id),
                           'audience', pg_catalog.jsonb_build_object(
                              'countries', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'slot', c.slot, 'country_code', c.country_code,
                                          'share_percent', c.share_percent)
                                        order by c.slot)
                                   from profiles.creator_audience_countries c
                                  where c.social_account_id = s.id), '[]'::jsonb),
                              'ages', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'age_band', g.age_band_code,
                                          'share_percent', g.share_percent)
                                        order by g.age_band_code)
                                   from profiles.creator_audience_ages g
                                  where g.social_account_id = s.id), '[]'::jsonb),
                              'genders', coalesce((
                                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                          'gender', g.gender_code,
                                          'share_percent', g.share_percent)
                                        order by g.gender_code)
                                   from profiles.creator_audience_genders g
                                  where g.social_account_id = s.id), '[]'::jsonb)),
                           'created_at', privacy.iso_utc(s.created_at),
                           'updated_at', privacy.iso_utc(s.updated_at))
                         order by s.created_at, s.id)
                    from profiles.creator_social_accounts s
                   where s.account_id = p.account_id), '[]'::jsonb),
               'metrics_history', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network', h.network_code,
                           'followers_count', h.followers_count,
                           'posts_last_30_days', h.posts_last_30_days,
                           'avg_comments_per_post', h.avg_comments_per_post,
                           'figures_source', h.figures_source,
                           'confirmed', h.confirmed,
                           'recorded_at', privacy.iso_utc(h.recorded_at),
                           'recorded_by', case when h.recorded_by_account_id = p.account_id
                                               then 'self' else 'INFLUX' end)
                         order by h.recorded_at, h.id)
                    from profiles.creator_network_metrics_history h
                   where h.account_id = p.account_id), '[]'::jsonb),
               -- 0226 (08 RG4, RG10; fiche invariant 16): each creator request (network, level,
               -- status, dates, reason, message to the creator) and each network badge (network,
               -- level, state, date, source, period, observed figures, expiry, withdrawal); never an
               -- evidence, a code, the observed handle, the platform reference, an agent, the lock,
               -- the internal comment nor the declared values at the decision (the gap, RG41).
               -- 0235 (fiche invariants 13, 14): the origin of each request (D83), the message of a
               -- withdrawal on its badge, each contest (target, network, level, reason, text, dates,
               -- state, outcome reason and message, cause of a withdrawal; never the deciders, the
               -- lock, the deadlines, review_mode nor the internal comment) and each entry of queue 6
               -- (network, the handle declared, count, dates, state, cause of a withdrawal; never the
               -- previous handle, the handle the agent read, an agent nor the internal comment)
               'verification', pg_catalog.jsonb_build_object(
                  'requests', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'network', r.network_code, 'level', r.level, 'status', r.status,
                              'created_at', privacy.iso_utc(r.created_at),
                              'submitted_at', privacy.iso_utc(r.submitted_at),
                              'decided_at', privacy.iso_utc(r.decided_at),
                              'rejection_reason', r.rejection_reason_code,
                              'member_message', r.member_message,
                              'cancelled_at', privacy.iso_utc(r.cancelled_at),
                              'closed_at', privacy.iso_utc(r.closed_at),
                              'opened_by', r.opened_by,
                              'opening_reason', r.opening_reason_code)
                            order by r.created_at, r.id)
                       from verification.verification_requests r
                      where r.account_id = p.account_id and r.population = 'creator'),
                     '[]'::jsonb),
                  'badges', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'network', b.network_code, 'level', b.level, 'state', b.state,
                              'granted_at', privacy.iso_utc(b.granted_at),
                              'source', b.evidence_source,
                              'period_start', b.observed_period_start,
                              'period_end', b.observed_period_end,
                              'observed_followers', b.observed_followers,
                              'observed_posts_last_30_days', b.observed_posts_last_30_days,
                              'observed_avg_comments', b.observed_avg_comments,
                              'observed_engagement_bp', b.observed_engagement_bp,
                              'expires_at', privacy.iso_utc(b.expires_at),
                              'revoked_at', privacy.iso_utc(b.revoked_at),
                              'revocation_reason', b.revocation_reason_code,
                              'revocation_message', (
                                 select q.member_message
                                   from verification.badge_revocation_requests q
                                  where q.dual_control_request_id = b.revocation_request_id
                                    and q.badge_id = b.id and q.executed_at is not null))
                            order by b.granted_at, b.id)
                       from verification.badges b
                      where b.account_id = p.account_id and b.level <> 'brand_verified'),
                     '[]'::jsonb),
                  'disputes', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'target', case when d.request_id is not null then 'refusal'
                                             else 'withdrawal' end,
                              'network', d.network_code, 'level', d.level,
                              'reason', d.reason_code,
                              'text', d.text,
                              'submitted_at', privacy.iso_utc(d.submitted_at),
                              'state', d.state,
                              'outcome_reason', d.outcome_reason_code,
                              'member_message', d.member_message,
                              'decided_at', privacy.iso_utc(d.decided_at),
                              'withdrawn_cause', d.withdrawn_cause,
                              'closed_at', privacy.iso_utc(d.closed_at))
                            order by d.submitted_at, d.id)
                       from verification.disputes d
                      where d.account_id = p.account_id), '[]'::jsonb),
                  'identifier_changes', coalesce((
                     select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                              'network', i.network_code,
                              'new_handle', i.new_handle,
                              'change_count', i.change_count,
                              'created_at', privacy.iso_utc(i.created_at),
                              'last_changed_at', privacy.iso_utc(i.last_changed_at),
                              'state', i.state,
                              'decided_at', privacy.iso_utc(i.decided_at),
                              'withdrawn_cause', i.withdrawn_cause,
                              'closed_at', privacy.iso_utc(i.closed_at))
                            order by i.created_at, i.id)
                       from verification.identifier_change_reviews i
                      where i.account_id = p.account_id), '[]'::jsonb)),
               -- 0245 (fiche invariant 15; modele -14): each visual (state, place, replacement,
               -- size, sides, caption, dates, refusal reason) with its statements of RG83 (caption
               -- declared, key of the text, instant); never the bytes, the key, the checksum, an
               -- agent, the lock, the deadlines, the internal comment nor the retention (EC-L2G-05-3)
               'portfolio', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'state', v.state,
                           'display_order', v.display_order,
                           'replacement', v.replaces_item_id is not null,
                           'byte_size', v.byte_size, 'width', v.width, 'height', v.height,
                           'caption', v.caption,
                           'created_at', privacy.iso_utc(v.created_at),
                           'stored_at', privacy.iso_utc(v.stored_at),
                           'decided_at', privacy.iso_utc(v.decided_at),
                           'rejection_reason', v.rejection_reason_code,
                           'withdrawn_at', privacy.iso_utc(v.withdrawn_at),
                           'purged_at', privacy.iso_utc(v.purged_at),
                           'brand_declarations', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'caption', d.caption,
                                       'statement_key', d.statement_key,
                                       'declared_at', privacy.iso_utc(d.declared_at))
                                     order by d.declared_at, d.id)
                                from profiles.portfolio_brand_declarations d
                               where d.portfolio_item_id = v.id
                                 and d.account_id = v.account_id), '[]'::jsonb))
                         order by v.created_at, v.id)
                    from profiles.portfolio_items v
                   where v.account_id = p.account_id), '[]'::jsonb),
               -- 0245: each examination of queue 2 (kind, state, dates, reason, message to the
               -- creator); never the internal comment, an agent, the lock nor the deadlines
               'review_entries', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', e.kind, 'state', e.state,
                           'created_at', privacy.iso_utc(e.created_at),
                           'decided_at', privacy.iso_utc(e.decided_at),
                           'rejection_reason', e.rejection_reason_code,
                           'member_message', e.member_message,
                           'closed_at', privacy.iso_utc(e.closed_at))
                         order by e.created_at, e.id)
                    from profiles.creator_review_entries e
                   where e.account_id = p.account_id), '[]'::jsonb),
               -- 0245 (04 §5.2): each value submitted for a moderated creator field, without its row
               -- key nor the id of a statement (EC-L2G-05-2)
               'field_revisions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'field', r.field_code,
                           'proposed_value',
                              case when pg_catalog.jsonb_typeof(r.proposed_value) = 'object'
                                   then r.proposed_value - 'brand_declaration_id'
                                   else r.proposed_value end,
                           'status', r.status,
                           'submitted_at', privacy.iso_utc(r.submitted_at),
                           'closed_at', privacy.iso_utc(r.closed_at))
                         order by r.submitted_at, r.field_code)
                    from profiles.creator_field_revisions r
                   where r.account_id = p.account_id), '[]'::jsonb),
               -- 0314 (l3d/modele.md §6; 11 RG22): each read of the feed of the open campaigns or
               -- of a campaign record (kind, campaign asked, sort, page, outcome, instant); never
               -- the id of a line (EC-L3D-02-1)
               'campaign_reads', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', r.kind,
                           'campaign_id', r.campaign_id,
                           'feed_sort', r.feed_sort,
                           'feed_page', r.feed_page,
                           'outcome', r.outcome,
                           'read_at', privacy.iso_utc(r.read_at))
                         order by r.read_at, r.id)
                    from search.creator_campaign_reads r
                   where r.creator_account_id = p.account_id), '[]'::jsonb),
               -- 0425 (D129; 11 RG32): each read of the feed journaled with its filters (instant,
               -- filters, sort, page, outcome, the count the feed served); never the id of a line
               -- nor the request id
               'campaign_searches', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'searched_at', privacy.iso_utc(q.created_at),
                           'filters', q.filters,
                           'sort', q.sort_code,
                           'page', q.page_reached,
                           'outcome', q.outcome,
                           'result_count', q.result_count)
                         order by q.created_at, q.id)
                    from search.search_queries q
                   where q.account_id = p.account_id), '[]'::jsonb),
               -- 0318 (modele §9; 10 RG30): the blocks the creator posed (the brand's legal name,
               -- reason, comment, dates); never a block posed against it nor by INFLUX; never an
               -- impression, a reason nor an exposure (RG8)
               'blocks', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'brand', a.legal_name,
                           'reason', b.reason_code,
                           'comment', b.comment,
                           'created_at', privacy.iso_utc(b.created_at),
                           'lifted_at', privacy.iso_utc(b.lifted_at))
                         order by b.created_at, b.id)
                    from matching.party_blocks b
                    left join profiles.advertiser_profiles a
                      on a.account_id = b.advertiser_account_id
                   where b.creator_account_id = p.account_id
                     and b.blocked_by_side = 'creator'), '[]'::jsonb),
               'created_at', privacy.iso_utc(p.created_at),
               'updated_at', privacy.iso_utc(p.updated_at))
             -- 0411 (modele §11, §3): its introductions as it reads them (the projection, its own
             -- submission included), its drafts of an application, its conversations and the
             -- messages of ITS channels (common, creator_private); never the other party's
             -- acceptance, refusal B, comment or account, never a request it never saw, never the
             -- sender's account nor the system parameters
             -- (only when it has one of them: the export of a member without any stays identical,
             -- EC-L4A-11-1)
             || (select case when (select pg_catalog.bool_and(k.value = '[]'::jsonb)
                                     from pg_catalog.jsonb_each(o.v) k) then '{}'::jsonb else o.v end
                   from (select pg_catalog.jsonb_build_object(
               'introductions', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'reference', i.reference,
                           'origin', i.origin,
                           'campaign_id', i.campaign_id,
                           'state', i.state,
                           'reason', i.reason_code,
                           'submitted_at', privacy.iso_utc(i.submitted_at),
                           'accepted_at', privacy.iso_utc(i.accepted_at),
                           'acceptance_current', i.acceptance_current,
                           'declined_at', privacy.iso_utc(i.declined_at),
                           'opened_at', privacy.iso_utc(i.opened_at),
                           'own_submission', i.own_submission)
                         order by i.submitted_at, i.opened_at, i.introduction_id)
                    from matching.introductions_of(p.account_id, 'creator', null) i),
                  '[]'::jsonb),
               'application_drafts', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'campaign_id', d.campaign_id,
                           'pitch', d.pitch,
                           'concept', d.concept,
                           'accepts_gift', d.accepts_gift,
                           'available_on_period', d.available_on_period,
                           'formats', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'network_code', f.network_code,
                                       'format_code', f.format_code)
                                     order by f.network_code, f.format_code)
                                from matching.application_draft_formats f
                               where f.creator_account_id = d.creator_account_id
                                 and f.campaign_id = d.campaign_id), '[]'::jsonb),
                           'created_at', privacy.iso_utc(d.created_at),
                           'updated_at', privacy.iso_utc(d.updated_at))
                         order by d.created_at, d.campaign_id)
                    from matching.application_drafts d
                   where d.creator_account_id = p.account_id), '[]'::jsonb),
               'conversations', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'kind', c.kind,
                           'reference', (select i.reference
                                           from matching.introductions_of(p.account_id, 'creator',
                                                                          c.introduction_id) i
                                          where c.introduction_id is not null),
                           'subject', c.subject,
                           'state', c.state,
                           'opened_at', privacy.iso_utc(c.opened_at),
                           'paused_at', privacy.iso_utc(c.paused_at),
                           'closed_at', privacy.iso_utc(c.closed_at),
                           'reopened_at', privacy.iso_utc(c.reopened_at),
                           'archived_at', privacy.iso_utc(c.archived_at),
                           'messages', coalesce((
                              select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                       'channel', m.channel,
                                       'kind', m.kind,
                                       'sender_role', m.sender_role,
                                       'body', m.body,
                                       'system_event_code', m.system_event_code,
                                       'created_at', privacy.iso_utc(m.created_at))
                                     order by m.created_at, m.id)
                                from messaging.messages m
                               where m.conversation_id = c.id
                                 and m.channel in ('common', 'creator_private')), '[]'::jsonb))
                         order by c.opened_at, c.id)
                    from messaging.conversations c
                   where exists (select 1 from messaging.conversation_participants cp
                                  where cp.conversation_id = c.id
                                    and cp.account_id = p.account_id
                                    and cp.participant_role = 'creator')), '[]'::jsonb)) as v) o)
             -- 0458 (SAD-04; sad/modele.md §6; social-apis 04 RG-CONF21): under social, its
             -- connections (metadata), their history, its audience sharing consents and their log,
             -- its aggregated account and audience snapshots; never a token, an OAuth state, a job,
             -- an anomaly, a score, the contents of a video (EC-SAD-01-1), an id nor the request id
             -- of a consent (only when it has one of them: the export of a creator without any stays
             -- identical, EC-L4A-11-1)
             || (select case when (select pg_catalog.bool_and(k.value = '[]'::jsonb)
                                     from pg_catalog.jsonb_each(o.v) k) then '{}'::jsonb
                             else pg_catalog.jsonb_build_object('social', o.v) end
                   from (select pg_catalog.jsonb_build_object(
               'connections', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', c.network_code,
                           'external_account_id', c.external_account_id,
                           'handle', c.external_handle,
                           'display_name', c.external_display_name,
                           'profile_url', c.external_profile_url,
                           'account_type', c.external_account_type,
                           'status', c.status,
                           'granted_scopes', pg_catalog.to_jsonb(c.granted_scopes),
                           'connected_at', privacy.iso_utc(c.connected_at),
                           'last_verified_at', privacy.iso_utc(c.last_verified_at),
                           'last_synced_at', privacy.iso_utc(c.last_synced_at),
                           'disconnected_at', privacy.iso_utc(c.disconnected_at),
                           'disconnect_reason', c.disconnect_reason)
                         order by c.connected_at, c.id)
                    from social.connections c
                   where c.account_id = p.account_id), '[]'::jsonb),
               'connection_history', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', h.network_code,
                           'event', h.event_kind,
                           'actor', case h.actor_type when 'creator' then 'self'
                                                      when 'provider' then 'provider'
                                                      else 'INFLUX' end,
                           'reason_code', h.reason_code,
                           'occurred_at', privacy.iso_utc(h.occurred_at))
                         order by h.occurred_at, h.id)
                    from social.connection_history h
                   where h.account_id = p.account_id), '[]'::jsonb),
               'audience_sharing_consents', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', l.network_code,
                           'dimension', s.dimension,
                           'shared_with_brands', s.is_shared_with_brands,
                           'includes_official_api', s.includes_official_api,
                           'label_version', s.label_version,
                           'updated_at', privacy.iso_utc(s.updated_at))
                         order by l.network_code, l.created_at, s.dimension)
                    from social.audience_sharing_consents s
                    join profiles.creator_social_accounts l on l.id = s.social_account_id
                   where s.account_id = p.account_id), '[]'::jsonb),
               'audience_sharing_consent_events', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', e.network_code,
                           'dimension', e.dimension,
                           'shared_with_brands', e.is_shared_with_brands,
                           'includes_official_api', e.includes_official_api,
                           'source', e.source,
                           'label_version', e.label_version,
                           'occurred_at', privacy.iso_utc(e.occurred_at))
                         order by e.occurred_at, e.id)
                    from social.audience_sharing_consent_events e
                   where e.account_id = p.account_id), '[]'::jsonb),
               'account_snapshots', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', n.network_code,
                           'provenance', n.provenance,
                           'collected_at', privacy.iso_utc(n.collected_at),
                           'period_start_date', n.period_start_date,
                           'period_end_date', n.period_end_date,
                           'is_instantaneous', n.is_instantaneous,
                           'followers_count', n.followers_count,
                           'followers_availability', n.followers_availability,
                           'followers_is_rounded', n.followers_is_rounded,
                           'total_views', n.total_views,
                           'total_content_count', n.total_content_count,
                           'posts_last_30_days', n.posts_last_30_days,
                           'avg_comments_last_12', n.avg_comments_last_12,
                           'period_views', n.period_views,
                           'period_reach', n.period_reach,
                           'period_impressions', n.period_impressions,
                           'period_likes', n.period_likes,
                           'period_comments', n.period_comments,
                           'period_shares', n.period_shares,
                           'period_saves', n.period_saves,
                           'avg_view_duration_sec', n.avg_view_duration_sec,
                           'avg_view_percentage_bp', n.avg_view_percentage_bp,
                           'metric_availability', n.metric_availability,
                           'platform_extras', n.platform_extras)
                         order by n.collected_at, n.id)
                    from social.account_snapshots n
                   where n.account_id = p.account_id), '[]'::jsonb),
               'audience_snapshots', coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'network_code', d.network_code,
                           'dimension', d.dimension,
                           'provenance', d.provenance,
                           'availability', d.availability,
                           'window_start_date', d.window_start_date,
                           'window_end_date', d.window_end_date,
                           'distribution', d.distribution,
                           'collected_at', privacy.iso_utc(d.collected_at))
                         order by d.collected_at, d.dimension, d.id)
                    from social.audience_demographics_snapshots d
                   where d.account_id = p.account_id), '[]'::jsonb)) as v) o)
        from profiles.creator_public_profiles p
       where p.account_id = p_account_id),

    -- Consentements: purpose, value, date, origin, evidence
    'consents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'purpose', c.purpose, 'granted', c.granted, 'source', c.source,
               'occurred_at', privacy.iso_utc(c.occurred_at), 'evidence', c.evidence)
             order by c.occurred_at, c.id)
        from identity.consent_events c
       where c.account_id = p_account_id), '[]'::jsonb),

    -- Conditions acceptées: version, date, nature, channel, language, IP address and browser
    'terms_acceptances', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'document_kind', v.document_kind, 'version_label', v.version_label,
               'version_locale', v.locale, 'accepted_at', privacy.iso_utc(t.accepted_at),
               'nature', t.nature, 'channel', t.channel, 'locale', t.locale,
               'ip_address', pg_catalog.host(t.ip_address), 'user_agent', t.user_agent)
             order by t.accepted_at, t.id)
        from identity.terms_acceptances t
        join identity.terms_versions v on v.id = t.terms_version_id
       where t.account_id = p_account_id), '[]'::jsonb),

    -- Sessions: creation, last activity, browser, country; never the token digest
    'sessions', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'created_at', privacy.iso_utc(s.created_at),
               'last_activity_at', privacy.iso_utc(s.last_activity_at),
               'surface', s.surface, 'browser', s.user_agent_summary,
               'country_code', s.country_code, 'revoked_at', privacy.iso_utc(s.revoked_at),
               'revocation_reason', s.revocation_reason)
             order by s.created_at, s.id)
        from identity.sessions s
       where s.account_id = p_account_id), '[]'::jsonb),

    -- E-mails transactionnels: code, date, language, status; never the content of a code
    'transactional_emails', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'email_code', t.email_code, 'priority', t.priority, 'locale', t.locale,
               'status', t.status, 'created_at', privacy.iso_utc(t.created_at),
               'sent_at', privacy.iso_utc(t.sent_at),
               'delivered_at', privacy.iso_utc(t.delivered_at),
               'failed_at', privacy.iso_utc(t.failed_at))
             order by t.created_at, t.id)
        from leads.transactional_sends t
       where t.account_id = p_account_id
          -- by address only when the line names no account (EC-J8-55)
          or (t.account_id is null and t.recipient_email = any (p_addresses))), '[]'::jsonb),

    -- Changements d'adresse: old and new addresses, dates; never the digests
    'email_changes', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'old_email', r.old_email, 'new_email', r.new_email,
               'created_at', privacy.iso_utc(r.created_at),
               'completed_at', privacy.iso_utc(r.completed_at),
               'cancelled_at', privacy.iso_utc(r.cancelled_at),
               'cancel_reason', r.cancel_reason)
             order by r.created_at, r.id)
        from identity.email_change_requests r
       where r.account_id = p_account_id), '[]'::jsonb),

    -- Incidents de délivrance: type, date, address concerned
    'email_delivery_incidents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'incident_type', i.incident_type, 'channel', i.channel,
               'occurred_at', privacy.iso_utc(i.occurred_at), 'email_address', i.email_address)
             order by i.occurred_at, i.id)
        from identity.email_delivery_incidents i
       where i.account_id = p_account_id), '[]'::jsonb),

    -- Signalements de secours naming a current or former address of the account
    'delivery_reports', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'received_at', privacy.iso_utc(d.received_at), 'login_email', d.login_email,
               'contact_email', d.contact_email, 'message', d.message, 'status', d.status)
             order by d.received_at, d.id)
        from backoffice.code_delivery_reports d
       where d.login_email = any (p_addresses)
          or d.contact_email = any (p_addresses)), '[]'::jsonb),

    -- Événements reçus de Brevo rattachés au compte (30 days window by purge)
    'brevo_events', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'event', e.event, 'occurred_at', privacy.iso_utc(e.occurred_at),
               'outcome', o.outcome, 'processed_at', privacy.iso_utc(o.processed_at))
             order by o.processed_at, o.event_id)
        from leads.brevo_inbound_outcomes o
        join leads.brevo_inbound_events e on e.id = o.event_id
       where o.account_id = p_account_id), '[]'::jsonb),

    -- Journal d'activité: code and date, an internal actor shown as INFLUX, no payload, no hash;
    -- 0302 (F3, jalons/l3a/f3.md): the codes classified exported only; 0310 (L3BS-5): the lines whose
    -- subject is a campaign of the account (the decisions and interventions of INFLUX, the system
    -- closure), an agent or the system shown as INFLUX, never named
    -- 0411 (modele §11): the introduction.* lines of an introduction it sees whose actor is INFLUX
    -- (created of a proposal, approved, rejected when it reads a refusal A, withdrawn, expired), the
    -- reveal, and the conversation.* lines of its conversations written by INFLUX; never the act of
    -- the other party (its acceptance, its refusal B), never claimed, claim_* nor reviewed
    -- (excluded_third_party), never a line of a request it never saw
    -- 0412 (L4AS-1, modele §4 P4): attached in the queue, its introduction.party_accepted of the
    -- attachment is served as introduction.created, the line its initiator holds (the projection
    -- gives it the origin of its own submission); the register keeps its line as written
    'activity_log', coalesce((
      with seen as materialized (
        select v.introduction_id, v.state, v.origin, v.opened_at,
               v.own_submission ->> 'kind' as own_kind
          from matching.introductions_of(p_account_id, 'advertiser', null) v
        union all
        select v.introduction_id, v.state, v.origin, v.opened_at,
               v.own_submission ->> 'kind' as own_kind
          from matching.introductions_of(p_account_id, 'creator', null) v
      )
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', case
                         when e.event_type = 'introduction.party_accepted'
                              and e.actor_account_id = p_account_id
                              and e.subject_type = 'introduction'
                              and e.subject_id in (select s.introduction_id from seen s
                                                    where s.own_kind = s.origin::text)
                           then 'introduction.created'
                         else e.event_type
                       end,
               'occurred_at', privacy.iso_utc(e.occurred_at),
               'actor', case when e.actor_account_id = p_account_id then 'self' else 'INFLUX' end)
             order by e.seq)
        from audit.audit_events e
        join audit.event_types t on t.code = e.event_type and t.export_class = 'exported'
       where e.actor_account_id = p_account_id
          or (e.subject_type = 'account' and e.subject_id = p_account_id)
          or (e.subject_type = 'campaign'
              and e.subject_id in (select c.id from campaigns.campaigns c
                                    where c.advertiser_account_id = p_account_id))
          or (e.subject_type = 'data_subject_request'
              and e.subject_id in (select d.id from backoffice.data_subject_requests d
                                    where d.requester_account_id = p_account_id))
          or (e.subject_type = 'introduction'
              and e.subject_id in (
                select s.introduction_id
                  from seen s
                 where (e.event_type = 'introduction.identity_revealed' and s.opened_at is not null)
                    or (e.actor_type <> 'member'
                        and (e.event_type in ('introduction.approved', 'introduction.expired')
                             or (e.event_type = 'introduction.created'
                                 and s.origin = 'influx_proposal')
                             or (e.event_type = 'introduction.rejected' and s.state = 'rejected')
                             or (e.event_type = 'introduction.withdrawn'
                                 and s.state in ('withdrawn', 'withdrawn_by_influx'))))))
          or (e.subject_type = 'conversation'
              and e.actor_type <> 'member'
              and e.event_type like 'conversation.%'
              and e.subject_id in (select cp.conversation_id
                                     from messaging.conversation_participants cp
                                    where cp.account_id = p_account_id
                                      and cp.participant_role <> 'agent'))), '[]'::jsonb),

    -- Rapports d'erreur of the account: date, route, service; the message and the browser of a
    -- BROWSER report only (a server message is a technical trace, EC-J8-56); never the stack
    'error_reports', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'occurred_at', privacy.iso_utc(x.occurred_at), 'route', x.route,
               'service', x.service,
               'message', case when x.service in ('web', 'backoffice') then x.message end,
               'browser', case when x.service in ('web', 'backoffice')
                               then x.user_agent_summary end)
             order by x.occurred_at, x.id)
        from ops.error_occurrences x
       where x.account_id = p_account_id), '[]'::jsonb),

    -- Demandes « mes données » of the requester
    'data_requests', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', d.id, 'request_type', d.request_type, 'channel', d.channel,
               'received_at', privacy.iso_utc(d.received_at), 'due_at', privacy.iso_utc(d.due_at),
               'status', d.status, 'completed_at', privacy.iso_utc(d.completed_at),
               'outcome', d.outcome_code)
             order by d.received_at, d.id)
        from backoffice.data_subject_requests d
       where d.requester_account_id = p_account_id), '[]'::jsonb),

    -- Destinataires: external id, last state, unsubscription
    'recipients', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'destination', s.destination, 'external_contact_id', s.external_contact_id,
               'last_status', s.last_status,
               'last_attempt_at', privacy.iso_utc(s.last_attempt_at),
               'last_success_at', privacy.iso_utc(s.last_success_at),
               'unsubscribed_at', privacy.iso_utc(s.unsubscribed_at),
               'suppressed_reason', s.suppressed_reason)
             order by s.destination)
        from leads.contact_sync_states s
       where s.account_id = p_account_id), '[]'::jsonb));

  return pg_catalog.jsonb_build_object(
    'format', 'influx.data_export',
    'version', 1,
    'generated_at', privacy.iso_utc(pg_catalog.now()),
    'account_id', p_account_id,
    'language', v_language,
    'time_zone', v_zone,
    'notice', p_notice,
    'categories', pg_catalog.to_jsonb(privacy.export_categories()),
    'data', v_data);
end
$$;

comment on function privacy.export_document(uuid, text[], jsonb) is
  'The export of an access request (runbook §4; 15 RG81: the requester''s data only, never a third '
  'party''s, never a digest of a token, a code, a throttle or the chain): {format: influx.data_export, '
  'version: 1, generated_at, account_id, language, time_zone, notice, categories, data} with the 15 '
  'categories of privacy.export_categories() (EC-J8-48); advertiser_profile carries the whole brand '
  'profile of 0202, its tagline (0349, D106), its lists and its contact person (04 §9.2), and '
  'logo_files, the metadata of '
  'its logo objects (0204: state, size, sides, dates; never the bytes nor the key), review_entries '
  '(0207: kind, state, dates, reason, message to the brand; never the internal comment, an agent '
  'nor the lock), field_revisions (0207: field, row, value, status, dates) and verification (0226: '
  'the internal block, the brand requests and badges) and campaigns (0306: each campaign as entered, '
  'its internal reference, total budget and budget band included, its state, dates and lists in '
  'their order, its declaration of RG85: instant, locale, hex hash; never its id, the author of '
  'the declaration, the suspended range nor erased_at; 0310: its cycle first_published_at, '
  'paused_at, pause_origin, closed_at, its reviews of queue 7 (state, dates, reason, message to the '
  'brand), its snapshots (version, instant, content, hex hash) and the interventions of INFLUX '
  '(kind, field, old and new value, reason, instant); never an agent, the commercial owner, a lock, '
  'a deadline, the first review, the duplicate alert nor an internal comment; 0340: its photos, '
  'place, state, size, sides and dates, never their key, checksum nor id), creator_searches '
  '(0318: instant, filters, sort, page, outcome, count_band of a search served above k or NULL, k '
  'block, campaign_title; never the exact count, an impression, a reason, an exposure nor a creator '
  'served), shortlists (0318: name, campaign_title, date, creators by alias with date and note), '
  'selection_requests (0325: instant, filters, campaign_title, language, message, state; never its '
  'id nor its deadline; 0338: joined_creators, the number of creators frozen when a shortlist was '
  'joined, never a creator) and '
  'blocks (0318: those the brand posed, creator_alias, reason, comment, dates); creator_profile '
  '(0219) carries the creator '
  'storefront of 0216 and 0218, its five lists, its identity, its network lines with their exact '
  'figures, bands (0352, D110: the bands of audience of each line too) and exact audience, the refused sectors, the history of the metrics (an agent '
  'author shown as INFLUX) and verification (0226: the creator requests and the network badges with '
  'their observed figures and period; 0235: disputes, identifier_changes), portfolio (0245: each '
  'visual, its state, place, replacement, size, sides, caption, dates and refusal reason, with its '
  'statements of RG83; never the bytes, the key nor the checksum), review_entries (0245: kind, '
  'state, dates, reason, message to the creator), field_revisions (0245: field, value, status, '
  'dates; never the row key) and campaign_reads (0314: kind, campaign asked, sort, page, outcome, '
  'instant of each read of the feed or of a campaign record; never the id of a line) and blocks '
  '(0318: those the creator posed, brand legal name, reason, comment, dates; never a block posed '
  'against the member nor by INFLUX, never who lifted it, never an impression); every '
  'request carries '
  'opened_by and opening_reason, every badge revocation_message (0235); never public_ref nor the id '
  'of a line or a history row, never an evidence, a code, an observed or previous handle, an agent, '
  'a decider, a lock, an internal or opening comment nor a declared value at a decision; NULL '
  'without a storefront; activity_log serves the codes whose export_class is exported only '
  '(0302, F3), the lines of the account, about the account and, since 0310 (L3BS-5), about its '
  'campaigns, an internal or system actor shown as INFLUX. Since 0411 (modele §11): advertiser_profile '
  'and creator_profile carry introductions (the projection matching.introductions_of: reference once '
  'revealed, origin, campaign, state as it reads it, reason, its own dates and acceptance, its own '
  'submission and formats), conversations (kind, reference, subject, state, dates, the messages of its '
  'channels only: channel, kind, sender_role, body, system_event_code, date) and, for the creator, '
  'application_drafts, these keys present only when one of them is not empty; activity_log adds the introduction.* lines of an introduction it sees written '
  'by INFLUX (created of a proposal, approved, rejected read as a refusal A, withdrawn, expired), the '
  'reveal, the conversation.* lines of its conversations written by INFLUX; never the other party''s '
  'acceptance, refusal B, comment or account, never claimed, claim_* nor reviewed, never a request '
  'it never saw. p_addresses: privacy.account_addresses(). SECURITY INVOKER owned by '
  'influx_privacy_definer, NO grant. Since 0412 (L4AS-1): a party attached in the queue reads its '
  'introductions as its initiator would (the projection) and its own introduction.party_accepted of '
  'the attachment as introduction.created in activity_log. Since 0425 (D129): creator_profile carries '
  'campaign_searches, each read of the feed of open campaigns journaled in search.search_queries '
  '(instant, filters, sort, page, outcome, the count the feed served; never the id of a line nor the '
  'request id). Since 0458 (SAD-04): creator_profile.social, only when one of its lists is not empty: '
  'connections (network, external account, handle, name, URL, type, status, scopes, dates, reason), '
  'connection_history (network, event, actor self, provider or INFLUX, reason, instant), '
  'audience_sharing_consents and audience_sharing_consent_events (network, dimension, the two flags, '
  'label version, source, dates; never the request id), account_snapshots and audience_snapshots '
  '(aggregated figures, distributions); never a token, an OAuth state, a job, an anomaly, a score nor '
  'the contents of a video.';

-- 3.2 The erasure (0137 ... 0349, 0411): unchanged but step 3 duodecies (0458)
create or replace function privacy.execute_request(
  p_request_id  uuid,
  p_notice      jsonb
)
returns table (
  request_type  text,
  auth_user_id  uuid
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_exec       record;
  v_account    record;
  v_addresses  text[];
  v_marker     text;
  v_document   jsonb;
  v_content    text;
  v_bytes      bytea;
  v_digest     bytea;
  v_export     uuid;
  v_fact       uuid := pg_catalog.gen_random_uuid();
  v_mail       uuid := pg_catalog.gen_random_uuid();
  v_withdrawn  uuid[];
  v_access     uuid;
  v_intro      record;
  v_conv       record;
  v_other      uuid;
  v_other_side matching.party_side;
  v_reason     matching.expiry_reason;
  v_saw        boolean;
  v_item       jsonb;
  v_expired    jsonb := '[]'::jsonb;
  v_closed     uuid[] := '{}'::uuid[];
  v_social     record;
  v_event      bigint;
begin
  -- The authorised, not yet executed row; another worker holding it, or nothing to do: no row.
  select e.request_id, e.request_type, e.account_id
    into v_exec
    from privacy.request_executions e
   where e.request_id = p_request_id
     and e.executed_at is null
     for update skip locked;
  if not found then
    return;
  end if;

  -- The request is still open; the requester is still an active account (locked).
  perform 1 from backoffice.data_subject_requests d
   where d.id = p_request_id and d.status <> 'closed'
     for update;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  select a.id, a.email, a.auth_user_id
    into v_account
    from identity.accounts a
   where a.id = v_exec.account_id and a.status = 'active'
     for update;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- EC-J8-42: the current and former addresses, read before anything changes
  v_addresses := privacy.account_addresses(v_account.id);

  if v_exec.request_type = 'access' then
    -- The notice of art. 15(1) a-h and 15(2), rendered by apps/api in the account's language
    -- (runbook §4), stored verbatim in the file.
    if p_notice is null or pg_catalog.jsonb_typeof(p_notice) <> 'object'
       or pg_catalog.octet_length(p_notice::text) > 65536 then
      raise exception 'the notice is a JSON object of at most 64 KiB'
        using errcode = 'invalid_parameter_value';
    end if;

    update privacy.request_executions set executed_at = pg_catalog.now()
     where request_id = p_request_id;

    -- Built FROM THE BASE, serialised ONCE: the stored text is the file delivered.
    v_document := privacy.export_document(v_account.id, v_addresses, p_notice);
    v_content  := pg_catalog.jsonb_pretty(v_document);
    v_bytes    := pg_catalog.convert_to(v_content, 'UTF8');
    v_digest   := pg_catalog.sha256(v_bytes);

    insert into privacy.data_exports (request_id, account_id, content, sha256, size_bytes, categories)
    values (p_request_id, v_account.id, v_content, v_digest, pg_catalog.octet_length(v_bytes),
            privacy.export_categories())
    returning id into v_export;

    -- runbook §4: the e-mail "export available until ...", P1, ids only, once per request
    insert into leads.outbox_events
      (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
    values
      (v_fact, 'privacy.export_ready', 'brevo_transactional', 'account:' || v_account.id::text, 100,
       pg_catalog.jsonb_build_object('event_id', v_fact, 'account_id', v_account.id,
                                     'request_id', p_request_id, 'export_id', v_export,
                                     'email_code', 'privacy.export_ready'),
       'privacy.export_ready:' || p_request_id::text);

    -- last: the chain lock is held until COMMIT (04 §7.2); never the content
    perform audit.append('privacy.export_published', 'data_subject_request', p_request_id,
                         pg_catalog.jsonb_build_object(
                           'sha256', pg_catalog.encode(v_digest, 'hex'),
                           'size_bytes', pg_catalog.octet_length(v_bytes),
                           'categories', pg_catalog.to_jsonb(privacy.export_categories())));
    return query select 'access'::text, null::uuid;
    return;
  end if;

  -- Erasure (04 §9.2, 21 §J8 point 6): the tables of Lot 1, the brand profile of L2B (0202), its
  -- logo (0204), its examinations (0207), the creator profile of L2D (0219), the verification of
  -- L2E (0226), of L2F (0235), the portfolio and queue 2 of L2G (0245), the campaigns of L3B (0306)
  -- and their entries, snapshots and interventions of L3C (0310), the reads of the open campaigns of
  -- L3D (0314), the creator search and the blocks of L3E (0318), the openings and the requests for a
  -- selection of L3F (0325), in ONE transaction.
  if p_notice is not null then
    raise exception 'an erasure takes no notice' using errcode = 'invalid_parameter_value';
  end if;
  v_marker := 'deleted+' || v_account.id::text || '@invalid';

  -- the address the Brevo deletion and the confirmation e-mail need, held until the closure
  -- (EC-J8-46, D72)
  update privacy.request_executions
     set executed_at = pg_catalog.now(), propagation_email = v_account.email
   where request_id = p_request_id;

  -- 1. the account: deleted, access closed, directly identifying data replaced (EC-J8-38)
  update identity.accounts
     set status        = 'deleted',
         deleted_at    = pg_catalog.now(),
         anonymized_at = pg_catalog.now(),
         email         = v_marker,
         display_name  = null
   where id = v_account.id;

  -- 2. the sessions, deleted with their re-authentication markers (04 §9.1, EC-J8-37)
  delete from identity.sessions where account_id = v_account.id;

  -- 3. the advertiser profile: the legal name (NOT NULL: a neutral label, EC-J8-38) and every
  -- column the brand entered (0202, EC-L2B-05-6), in ONE statement (the policy of the owner checks
  -- them together); its lists deleted; its contact person emptied, the row kept (04 §9.2)
  update profiles.advertiser_profiles
     set legal_name           = '[deleted]',
         primary_sector_code  = null,
         company_size_band    = null,
         website_domain       = null,
         presentation         = null,
         tagline              = null,
         exclusivity_band     = null,
         collaboration_rhythm = null,
         offers_non_monetary  = null,
         contact_role         = null,
         completeness_percent = null
   where account_id = v_account.id;
  delete from profiles.advertiser_secondary_sectors where account_id = v_account.id;
  delete from profiles.advertiser_target_markets where account_id = v_account.id;
  delete from profiles.advertiser_working_languages where account_id = v_account.id;
  delete from profiles.advertiser_topics where account_id = v_account.id;
  delete from profiles.advertiser_networks where account_id = v_account.id;
  delete from profiles.advertiser_formats where account_id = v_account.id;
  delete from profiles.advertiser_audience_countries where account_id = v_account.id;
  delete from profiles.advertiser_usage_rights where account_id = v_account.id;
  update profiles.advertiser_contact_details
     set contact_first_name = null,
         contact_email      = null,
         contact_phone      = null,
         contact_url        = null
   where account_id = v_account.id;

  -- 3 bis. the logo (0204, stockage.md §7): every object of the account to purge, unreachable at
  -- once, removed from Storage by the task storage_purge; its daily usage deleted
  update profiles.brand_logo_objects
     set state              = 'purging',
         purge_requested_at = pg_catalog.now()
   where account_id = v_account.id and state <> 'purging';
  delete from profiles.storage_daily_usage where account_id = v_account.id;

  -- 3 ter. the examinations (0207, file.md A1): the submitted values deleted; the entries kept,
  -- pseudonymous (the trace of a human decision, 06 RG6), their texts emptied, an open one
  -- withdrawn now
  delete from profiles.profile_field_revisions where account_id = v_account.id;
  update profiles.advertiser_review_entries
     set state            = case when state = 'open' then 'withdrawn'::profiles.review_entry_state
                                 else state end,
         closed_at        = coalesce(closed_at, pg_catalog.now()),
         member_message   = null,
         internal_comment = null
   where account_id = v_account.id;

  -- 3 quater. the creator profile (0216 to 0218; modele.md §0219; Q18): the storefront kept (its
  -- keys, its alias, its country), suspended, out of every search, every other column emptied in
  -- ONE statement (the policy checks them together; EC-L2D-06-2); its lists, its derived rows, its
  -- exact audience, its refused sectors and the history of its metrics deleted; its identity
  -- emptied, the row kept (04 §9.2, EC-L2D-06-3); its network lines kept for L2E, their handle,
  -- pseudonym, URL, figures and date emptied (EC-L2D-06-4). Nothing is derived again: every trigger
  -- of 0218 and the history guard of 0217 skip influx_privacy_definer.
  update profiles.creator_public_profiles
     set status                         = 'suspended',
         is_searchable                  = false,
         published_at                   = null,
         headline                       = null,
         bio                            = null,
         primary_topic_code             = null,
         residence_region_code          = null,
         travel_scope                   = null,
         collaboration_experience_band  = null,
         main_audience_country          = null,
         main_audience_share_band       = null,
         audience_gender_band           = null,
         delivery_lead_band             = null,
         max_exclusivity_band           = null,
         accepts_non_monetary           = false,
         availability_band              = null,
         availability_declared_at       = null
   where account_id = v_account.id;
  delete from profiles.creator_topics where account_id = v_account.id;
  delete from profiles.creator_publication_languages where account_id = v_account.id;
  delete from profiles.creator_tones where account_id = v_account.id;
  delete from profiles.creator_formats where account_id = v_account.id;
  delete from profiles.creator_usage_rights where account_id = v_account.id;
  delete from profiles.creator_public_audience where account_id = v_account.id;
  delete from profiles.creator_public_networks where account_id = v_account.id;
  delete from profiles.creator_audience_countries where account_id = v_account.id;
  delete from profiles.creator_audience_ages where account_id = v_account.id;
  delete from profiles.creator_audience_genders where account_id = v_account.id;
  delete from profiles.creator_refused_sectors where account_id = v_account.id;
  delete from profiles.creator_network_metrics_history where account_id = v_account.id;
  update profiles.creator_identities
     set legal_first_name      = null,
         legal_last_name       = null,
         contact_email         = null,
         contact_phone         = null,
         address_line          = null,
         postal_code           = null,
         city                  = null,
         country_code          = null,
         completeness_percent  = 0
   where account_id = v_account.id;
  update profiles.creator_social_accounts
     set handle                 = null,
         pseudonym              = null,
         profile_url            = null,
         followers_count        = null,
         posts_last_30_days     = null,
         avg_comments_per_post  = null,
         avg_reach_per_post     = null,
         engagement_rate_bp     = null,
         figures_measured_at    = null
   where account_id = v_account.id;

  -- 3 quinquies. the verification (0221 to 0225; 08 §8 « Le compte est supprimé »; 04 §9.1): the
  -- decisions and the badges kept 3 years, pseudonymous (08 Q2), everything that names the person
  -- removed. The open requests withdrawn (cancelled: the trigger of 0223 puts their evidence to
  -- purging) and, for every request, the message, the internal comment and the lock emptied in ONE
  -- statement (the policy checks them together; EC-L2E-10-6); the codes deleted with the agent's
  -- finding (handle, platform reference, domain); the holding badges revoked account_closed and
  -- every badge without its handle ('[deleted]', EC-L2E-10-3) nor its platform reference
  -- (EC-L2E-10-4); every remaining evidence to purging, removed from Storage by the task
  -- storage_purge, its row and checksum kept (08 RG86); the internal block of a brand deleted
  -- (EC-L2E-10-5). The history rows agent_observed of 0225 went with the history above.
  update verification.verification_requests
     set status                = case when status in ('draft', 'pending')
                                      then 'cancelled'::verification.request_status
                                      else status end,
         cancelled_at          = case when status in ('draft', 'pending') then pg_catalog.now()
                                      else cancelled_at end,
         closed_at             = coalesce(closed_at, pg_catalog.now()),
         member_message        = null,
         internal_comment      = null,
         opening_comment       = null,
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null
   where account_id = v_account.id;
  delete from verification.ownership_codes where account_id = v_account.id;
  update verification.badges
     set state                         = case when state in ('active', 'to_refresh', 'to_reconfirm')
                                              then 'revoked'::verification.badge_state
                                              else state end,
         revoked_at                    = case when state in ('active', 'to_refresh', 'to_reconfirm')
                                              then pg_catalog.now() else revoked_at end,
         revocation_reason_code        = case when state in ('active', 'to_refresh', 'to_reconfirm')
                                              then 'account_closed' else revocation_reason_code end,
         observed_handle_at_decision   = case when level = 'brand_verified' then null
                                              else '[deleted]' end,
         observed_platform_account_ref = null
   where account_id = v_account.id;
  update verification.evidence_files
     set state              = 'purging',
         purge_requested_at = pg_catalog.now()
   where account_id = v_account.id and state in ('pending', 'active');
  delete from profiles.advertiser_internal_details where account_id = v_account.id;

  -- 3 sexies. the data of L2F (0231 to 0234; l2f-fiche invariant 14; 04 §9.1): the withdrawal
  -- requests, the contests and the entries of queue 6 kept 3 years with the decisions, pseudonymous;
  -- every text emptied (texts_erased_at written), an open contest or entry withdrawn account_erased
  -- and its lock cleared, in ONE statement each (the policies check them together); no register line
  -- (EC-L2F-10-4). The opening comment of a request went with its other texts above.
  update verification.badge_revocation_requests
     set member_message  = null,
         texts_erased_at = coalesce(texts_erased_at, pg_catalog.now())
   where account_id = v_account.id;
  update verification.disputes
     set state                 = case when state = 'open'
                                      then 'withdrawn'::verification.dispute_state else state end,
         withdrawn_cause       = case when state = 'open' then 'account_erased'
                                      else withdrawn_cause end,
         closed_at             = coalesce(closed_at, pg_catalog.now()),
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null,
         text                  = null,
         member_message        = null,
         internal_comment      = null,
         texts_erased_at       = coalesce(texts_erased_at, pg_catalog.now())
   where account_id = v_account.id;
  update verification.identifier_change_reviews
     set state                 = case when state = 'open'
                                      then 'withdrawn'::verification.identifier_review_state
                                      else state end,
         withdrawn_cause       = case when state = 'open' then 'account_erased'
                                      else withdrawn_cause end,
         closed_at             = coalesce(closed_at, pg_catalog.now()),
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null,
         previous_handle       = null,
         new_handle            = null,
         observed_handle       = null,
         internal_comment      = null,
         texts_erased_at       = coalesce(texts_erased_at, pg_catalog.now())
   where account_id = v_account.id;

  -- 3 septies. the data of L2G (0242 to 0244; l2g/modele -14; fiche invariant 15): every visual to
  -- purging at once (the erasure prevails over the 30 days of retention), removed from Storage by the
  -- task storage_purge, its row and its decision kept, pseudonymous; its caption, its internal comment
  -- and the link to its statement emptied in ONE statement (the policy checks them together); the
  -- statements of RG83 and the creator revisions deleted; the entries of queue 2 kept, pseudonymous
  -- (the trace of a human decision, as 0207), their texts emptied, an open one withdrawn now. The
  -- triggers of 0242 and 0243 that act for a member or a former creator skip influx_privacy_definer;
  -- the daily Storage usage went with 3 bis.
  update profiles.portfolio_items
     set state                = case when state in ('purging', 'purged') then state
                                     else 'purging'::profiles.portfolio_item_state end,
         caption              = null,
         internal_comment     = null,
         brand_declaration_id = null
   where account_id = v_account.id;
  delete from profiles.portfolio_brand_declarations where account_id = v_account.id;
  delete from profiles.creator_field_revisions where account_id = v_account.id;
  update profiles.creator_review_entries
     set state            = case when state = 'open' then 'withdrawn'::profiles.review_entry_state
                                 else state end,
         closed_at        = coalesce(closed_at, pg_catalog.now()),
         member_message   = null,
         internal_comment = null
   where account_id = v_account.id;

  -- 3 octies. the campaigns of L3B (0303 to 0305; l3b/modele.md §7; 09 l. 993; fiche invariant
  -- 10): nothing deleted (the connections of Lot 4 will point at them); every campaign closed and
  -- marked erased, its free texts, its internal reference and its total budget emptied in ONE
  -- statement (the policy checks them together); its key messages (free texts) deleted; its codes,
  -- dates, budget band and declaration of RG85 kept, pseudonymous. The freeze of 0303 does not act
  -- for influx_privacy_definer; no register line (03 P8). 0310 (l3c/modele.md §9; EC-L3C-05-3, -4):
  -- the entries of queue 7 kept, pseudonymous (the trace of a human decision, as 0207), an open one
  -- withdrawn and its lock cleared, their message, comment and opinion emptied (texts_erased_at);
  -- the free texts of every snapshot emptied, its codes, version, instant and hash kept; the values
  -- and the comment of every intervention emptied, its kind, field, reason and author kept. The
  -- guards of 0308 and 0309 let influx_privacy_definer alone through. Entries first: a withdrawn
  -- entry no longer waits on the campaign it closes.
  update campaigns.campaign_review_entries
     set state                 = case when state = 'open'
                                      then 'withdrawn'::campaigns.review_entry_state else state end,
         closed_at             = coalesce(closed_at, pg_catalog.now()),
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null,
         member_message        = null,
         internal_comment      = null,
         first_review_opinion  = null,
         texts_erased_at       = coalesce(texts_erased_at, pg_catalog.now())
   where advertiser_account_id = v_account.id;
  update campaigns.campaign_published_snapshots s
     set payload = s.payload || pg_catalog.jsonb_build_object(
                                  'title', null, 'publicSummary', null, 'brief', null,
                                  'productDescription', null, 'restrictions', null,
                                  'keyMessages', '[]'::jsonb)
   where s.campaign_id in (select c.id from campaigns.campaigns c
                            where c.advertiser_account_id = v_account.id);
  update campaigns.agent_interventions
     set old_value        = null,
         new_value        = null,
         internal_comment = null
   where advertiser_account_id = v_account.id;
  delete from campaigns.campaign_key_messages m
   where m.campaign_id in (select c.id from campaigns.campaigns c
                            where c.advertiser_account_id = v_account.id);
  update campaigns.campaigns
     set status              = 'closed'::campaigns.campaign_status,
         erased_at           = pg_catalog.now(),
         title               = null,
         public_summary      = null,
         brief               = null,
         internal_reference  = null,
         product_description = null,
         restrictions        = null,
         total_budget_minor  = null
   where advertiser_account_id = v_account.id;
  -- 0340 (D99; EC-RUG-fix-7-4): every photo of its campaigns to purging at once (the erasure prevails
  -- over the 30 days of retention, as the visuals of 0245), its place freed in the same statement (the
  -- policy checks them together); removed from Storage by the task storage_purge, its row kept,
  -- pseudonymous; no register line (03 P8)
  update campaigns.campaign_photos
     set state    = case when state in ('purging', 'purged') then state
                         else 'purging'::campaigns.campaign_photo_state end,
         position = null
   where advertiser_account_id = v_account.id;

  -- 3 nonies. the reads of the open campaigns of L3D (0314; l3d/modele.md §6; 04 §9): every line of
  -- the account deleted, none kept pseudonymous; the account is deleted above, the only state the
  -- policy and the guard of the journal let the owner of the erasure delete in
  delete from search.creator_campaign_reads where creator_account_id = v_account.id;

  -- 3 decies. the creator search and the blocks of L3E (0316, 0317; l3e/modele.md §9; 04 §9;
  -- EC-L3E-05-3): deleted, none kept pseudonymous. A brand: its searches with their impressions and
  -- reasons, its shortlists with their creators; a creator: its impressions and reasons in any
  -- search, its place in any shortlist, its exposure; either: every block of a pair it belongs to,
  -- whoever posed it. Children first; the account is deleted above, the only state the policies and
  -- the guards of 0316 and 0317 let the owner of the erasure delete in. 0325 (l3f/modele.md §2,
  -- §6): the openings of a profile, by the brand that opened or of the creator opened, before the
  -- searches they name; the requests of a brand for a selection by the team
  delete from search.profile_openings o
   where o.account_id = v_account.id or o.creator_account_id = v_account.id;
  -- 0338 (RUD-08, RU-22; RUD-T08.8): the creators frozen in a request, those of an erased brand's
  -- requests and every line naming an erased creator, before the requests they name
  delete from search.selection_request_creators j
   where j.creator_account_id = v_account.id
      or j.request_id in (select r.id from search.selection_requests r
                           where r.advertiser_account_id = v_account.id);
  delete from search.selection_requests where advertiser_account_id = v_account.id;
  delete from search.impression_reasons r
   where r.creator_account_id = v_account.id
      or r.search_query_id in (select q.id from search.search_queries q
                                where q.account_id = v_account.id);
  delete from search.search_impressions i
   where i.creator_account_id = v_account.id
      or i.search_query_id in (select q.id from search.search_queries q
                                where q.account_id = v_account.id);
  delete from search.search_queries where account_id = v_account.id;
  delete from search.creator_exposures where creator_account_id = v_account.id;
  delete from search.shortlist_items i
   where i.creator_account_id = v_account.id
      or i.shortlist_id in (select s.id from search.shortlists s
                             where s.advertiser_account_id = v_account.id);
  delete from search.shortlists where advertiser_account_id = v_account.id;
  delete from matching.party_blocks
   where advertiser_account_id = v_account.id or creator_account_id = v_account.id;

  -- 3 undecies. 0411 (modele §11; 04 §9.2): the introductions, submissions, drafts and conversations.
  -- Nothing of an introduction, a deal, a register line or a message is ever deleted.
  -- its drafts of an application deleted
  delete from matching.application_draft_formats where creator_account_id = v_account.id;
  delete from matching.application_drafts where creator_account_id = v_account.id;
  -- the texts of its submissions emptied, the submission kept (kind, dates, formats; 0402 guard)
  update matching.interest_submissions
     set pitch = null, concept = null, erased_at = pg_catalog.now()
   where submitted_by_account_id = v_account.id and erased_at is null;
  -- an introduction not revealed and still running: expired, the reason by the erased side; the
  -- other party, if it saw it and is active, receives the neutral closure (modele §10)
  for v_intro in
    select i.id, i.status, i.advertiser_account_id, i.creator_account_id
      from matching.introductions i
     where (i.advertiser_account_id = v_account.id or i.creator_account_id = v_account.id)
       and i.identity_revealed_at is null
       and i.status in ('pending_review', 'in_review', 'approved')
     order by i.id
       for update
  loop
    if v_intro.advertiser_account_id = v_account.id then
      v_other := v_intro.creator_account_id;
      v_other_side := 'creator';
      v_reason := 'advertiser_suspended';
    else
      v_other := v_intro.advertiser_account_id;
      v_other_side := 'advertiser';
      v_reason := 'creator_unavailable';
    end if;
    v_saw := exists (select 1 from matching.introductions_of(v_other, v_other_side, v_intro.id))
             and exists (select 1 from identity.accounts a
                          where a.id = v_other and a.status = 'active');
    update matching.introductions
       set status = 'expired', expiry_reason = v_reason
     where id = v_intro.id;
    if v_saw then
      perform matching.queue_introduction_email(v_intro.id, 'expiry_neutral', v_other,
                                                pg_catalog.gen_random_uuid());
    end if;
    v_expired := v_expired || pg_catalog.jsonb_build_object('id', v_intro.id,
                                                            'from_status', v_intro.status,
                                                            'expiry_reason', v_reason);
  end loop;
  -- the free comments of its introductions emptied (refusal B, refusal A; EC-L4A-11-2)
  update matching.introductions i
     set decline_comment = null, rejection_comment = null
   where (i.advertiser_account_id = v_account.id or i.creator_account_id = v_account.id)
     and (i.decline_comment is not null or i.rejection_comment is not null);
  -- a revealed introduction is KEPT as is (pseudonymised account, deal, register, messages); every
  -- open, active or paused conversation of its introductions, or direct to it, closed compte_supprime
  -- by the owner agent (an internal account, EC-L4A-11-3), party.account_deleted {side} in common
  for v_conv in
    select c.id, c.kind,
           coalesce(i.owner_agent_id,
                    (select p.account_id
                       from messaging.conversation_participants p
                      where p.conversation_id = c.id and p.participant_role = 'agent'
                      order by p.joined_at, p.account_id
                      limit 1)) as closer,
           case when i.advertiser_account_id = v_account.id then 'advertiser'
                else 'creator' end as side
      from messaging.conversations c
      left join matching.introductions i on i.id = c.introduction_id
     where c.state in ('open', 'active', 'paused')
       and ((c.kind = 'introduction'
             and (i.advertiser_account_id = v_account.id or i.creator_account_id = v_account.id))
            or (c.kind = 'direct' and c.direct_account_id = v_account.id))
     order by c.id
       for update of c
  loop
    continue when v_conv.closer is null;
    update messaging.conversations
       set state = 'closed', closure_reason_code = 'compte_supprime',
           closed_by_account_id = v_conv.closer
     where id = v_conv.id;
    continue when not found;
    if v_conv.kind = 'introduction' then
      insert into messaging.messages
        (id, conversation_id, channel, kind, system_event_code, system_params)
      values (pg_catalog.gen_random_uuid(), v_conv.id, 'common', 'system', 'party.account_deleted',
              pg_catalog.jsonb_build_object('side', v_conv.side));
    end if;
    v_closed := v_closed || v_conv.id;
  end loop;

  -- 3 duodecies. 0458 (SAD-04; sad/modele.md §6; social-apis 04 RG-CONF20, RG-CONF22): its social
  -- connections. Every audience sharing consent of its lines still shared or including the API turned
  -- false, one erasure event each (the line refreshed by the consent trigger of 0456); its connections
  -- kept, pseudonymised (deleted:<id>, handle, name and URL emptied) and disconnected account_erased,
  -- which releases the anti-hijack index (0413), one connection_history line for each one not yet
  -- disconnected; its pending jobs but revocation_cleanup cancelled and one revocation_cleanup job per
  -- connection (0422 pattern): the worker wipes the tokens after the commit, no network call here
  -- (EC-SAD-04-3); its account and audience snapshots and its contents deleted (their metrics by
  -- cascade). The history and the consent log are kept, pseudonymous (identity.consent_events).
  for v_social in
    select c.social_account_id, c.dimension, l.network_code
      from social.audience_sharing_consents c
      join profiles.creator_social_accounts l on l.id = c.social_account_id
     where c.account_id = v_account.id
       and (c.is_shared_with_brands or c.includes_official_api)
     order by c.social_account_id, c.dimension
       for update of c
  loop
    insert into social.audience_sharing_consent_events
      (account_id, social_account_id, network_code, dimension, is_shared_with_brands,
       includes_official_api, source)
    values (v_account.id, v_social.social_account_id, v_social.network_code, v_social.dimension,
            false, false, 'erasure')
    returning id into v_event;
    update social.audience_sharing_consents c
       set is_shared_with_brands = false,
           includes_official_api = false,
           last_event_id         = v_event
     where c.social_account_id = v_social.social_account_id
       and c.dimension = v_social.dimension;
  end loop;
  insert into social.connection_history
    (connection_id, account_id, network_code, event_kind, actor_type, reason_code, metadata)
  select c.id, c.account_id, c.network_code, 'disconnected', 'system', 'account_erased',
         pg_catalog.jsonb_build_object('previousStatus', c.status)
    from social.connections c
   where c.account_id = v_account.id
     and c.status <> 'disconnected'
   order by c.id;
  update social.connections c
     set external_account_id   = 'deleted:' || c.id::text,
         external_handle       = null,
         external_display_name = null,
         external_profile_url  = null,
         status                = 'disconnected',
         disconnected_at       = coalesce(c.disconnected_at, pg_catalog.now()),
         disconnect_reason     = 'account_erased',
         next_sync_at          = null
   where c.account_id = v_account.id;
  update social.sync_jobs j
     set status      = 'cancelled',
         finished_at = pg_catalog.now()
   where j.account_id = v_account.id
     and j.status = 'pending'
     and j.job_kind <> 'revocation_cleanup';
  insert into social.sync_jobs
    (connection_id, account_id, network_code, job_kind, priority, status, idempotency_key)
  select c.id, c.account_id, c.network_code, 'revocation_cleanup', 0, 'pending',
         'revocation_cleanup:' || c.id::text
    from social.connections c
   where c.account_id = v_account.id
   order by c.id
  on conflict (idempotency_key) where status in ('pending', 'processing') do nothing;
  delete from social.content_items where account_id = v_account.id;
  delete from social.audience_demographics_snapshots where account_id = v_account.id;
  delete from social.account_snapshots where account_id = v_account.id;


  -- 4. the plain addresses of the Lot 1 tables (21 §J8; EC-J8-39, EC-J8-40, EC-J8-41, EC-J8-44)
  -- the closed address changes: their two addresses only; the open one (at most one): cancelled
  -- account_deleted, its digests cleared (never read: the owner has no right on them)
  update identity.email_change_requests
     set old_email = v_marker,
         new_email = 'deleted+' || v_account.id::text || '.new@invalid'
   where account_id = v_account.id
     and (completed_at is not null or cancelled_at is not null);
  update identity.email_change_requests
     set old_email     = v_marker,
         new_email     = 'deleted+' || v_account.id::text || '.new@invalid',
         cancelled_at  = pg_catalog.now(),
         cancel_reason = 'account_deleted',
         old_code_hash = null,
         new_code_hash = null
   where account_id = v_account.id
     and completed_at is null and cancelled_at is null;

  update identity.email_delivery_incidents
     set email_address = v_marker,
         payload       = case when pg_catalog.strpos(payload::text, '@') > 0
                              then '{}'::jsonb else payload end
   where account_id = v_account.id;

  -- EC-J8-55: v_addresses holds no address another account holds or held, and a row that names
  -- an account is matched by address only when it names THIS one (or none)
  update backoffice.code_delivery_reports
     set login_email = v_marker, contact_email = v_marker, message = null
   where login_email = any (v_addresses) or contact_email = any (v_addresses);

  update leads.brevo_inbound_events e
     set email = null
   where e.email is not null
     and (e.account_ref = v_account.id
          or exists (select 1 from leads.brevo_inbound_outcomes o
                      where o.event_id = e.id and o.account_id = v_account.id)
          or (e.email = any (v_addresses)
              and (e.account_ref is null or e.account_ref = v_account.id)
              and not exists (select 1 from leads.brevo_inbound_outcomes o
                               where o.event_id = e.id and o.account_id <> v_account.id)));

  update leads.transactional_sends
     set recipient_email = v_marker
   where account_id is null and recipient_email = any (v_addresses);

  update backoffice.member_invitations i
     set email = v_marker
   where i.email <> v_marker
     and (i.account_id is null or i.account_id = v_account.id)
     and (i.account_id = v_account.id
          or i.email = any (v_addresses)
          or i.id = (select a.signup_invitation_id from identity.accounts a where a.id = v_account.id));

  -- 5. any export of the account still holding a content: purged (purged_at by the guard); the
  -- member can no longer sign in to download it (D72)
  update privacy.data_exports set content = null
   where account_id = v_account.id and purged_at is null;

  -- 5 bis. D72, EC-DZ-3: an access request of the account still open is withdrawn (at most one,
  -- index data_subject_requests_open_idx); its execution, if any, is left out of E-5 from now on
  with withdrawn as (
    update backoffice.data_subject_requests d
       set status = 'closed', outcome_code = 'retiree_par_le_demandeur'
     where d.requester_account_id = v_account.id
       and d.request_type = 'access'
       and d.status <> 'closed'
    returning d.id
  )
  select pg_catalog.array_agg(w.id) into v_withdrawn from withdrawn w;

  -- 6. 04 §9.2 point 4, 15 RG79: the propagation, P0, ids only (RG74), once per account by nature
  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
  select v_fact, 'account.deleted', d.destination, 'account:' || v_account.id::text, 0,
         pg_catalog.jsonb_build_object('event_id', v_fact, 'account_id', v_account.id,
                                       'request_id', p_request_id),
         'account.deleted:' || v_account.id::text
    from (values ('brevo_contact'::leads.outbox_destination),
                 ('apollo_contact'::leads.outbox_destination)) d (destination);

  -- 7. D72 §2.2: the e-mail "your account is deleted" (the answer of art. 12(3)), P1, ids only,
  -- once per request, to the held address (privacy.read_erasure_notification_subject)
  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
  values
    (v_mail, 'privacy.erasure_completed', 'brevo_transactional', 'account:' || v_account.id::text,
     100,
     pg_catalog.jsonb_build_object('event_id', v_mail, 'account_id', v_account.id,
                                   'request_id', p_request_id,
                                   'email_code', 'privacy.erasure_completed'),
     'privacy.erasure_completed:' || p_request_id::text);

  -- last: the chain lock is held until COMMIT (04 §7.2)
  if v_withdrawn is not null then
    foreach v_access in array v_withdrawn loop
      perform audit.append('privacy.request_completed', 'data_subject_request', v_access,
                           pg_catalog.jsonb_build_object('request_type', 'access',
                                                         'outcome_code', 'retiree_par_le_demandeur'));
    end loop;
  end if;
  -- 0411: the expiries and the closures of step 3 undecies (identifiers and codes only)
  for v_item in select x from pg_catalog.jsonb_array_elements(v_expired) x loop
    perform audit.append('introduction.expired', 'introduction', (v_item ->> 'id')::uuid,
                         pg_catalog.jsonb_build_object('from_status', v_item ->> 'from_status',
                                                       'expiry_reason', v_item ->> 'expiry_reason'));
  end loop;
  foreach v_access in array v_closed loop
    perform audit.append('conversation.closed', 'conversation', v_access,
                         pg_catalog.jsonb_build_object('reason_code', 'compte_supprime'));
  end loop;
  -- 0458: the consents of step 3 duodecies, one line per network line (network code, dimension codes,
  -- source; never a value, RG-CONF20)
  for v_social in
    select e.social_account_id, e.network_code,
           pg_catalog.array_agg(e.dimension order by e.dimension) as dimensions
      from social.audience_sharing_consent_events e
     where e.account_id = v_account.id and e.source = 'erasure'
     group by e.social_account_id, e.network_code
     order by e.network_code, e.social_account_id
  loop
    perform audit.append('social.audience_consent_changed', 'creator_social_account',
                         v_social.social_account_id,
                         pg_catalog.jsonb_build_object('networkCode', v_social.network_code,
                                                       'dimensions',
                                                       pg_catalog.to_jsonb(v_social.dimensions),
                                                       'source', 'erasure'));
  end loop;
  perform audit.append('account.anonymized', 'account', v_account.id,
                       pg_catalog.jsonb_build_object('request_id', p_request_id));

  -- the GoTrue user is deleted by the worker AFTER the commit (admin API), then recorded
  return query select 'erasure'::text, v_account.auth_user_id;
end
$$;

comment on function privacy.execute_request(uuid, jsonb) is
  'E-5 privacy.execute_request (03 P7; 15 RG75 step 6; 04 §9.2; 21 §J8 point 6; D72). Locks the '
  'authorised, not executed row FOR UPDATE SKIP LOCKED (none: no row). 42501 when the request is '
  'closed or the requester is no longer active. ACCESS: p_notice required (JSON object, 64 KiB at '
  'most, 22023 otherwise), stored under "notice"; the export built from the base '
  '(privacy.export_document), serialised once (jsonb_pretty), stored with its SHA-256, size and 15 '
  'categories, 7 days; privacy.export_ready to brevo_transactional (P1, ids, idempotency '
  'privacy.export_ready:<request>); privacy.export_published {sha256 hex, size_bytes, categories}; '
  'returns (access, NULL). ERASURE (admin 2V or member fresh code alike): p_notice NULL (22023 '
  'otherwise); the address held in propagation_email; account deleted, anonymised, '
  'deleted+<id>@invalid, display name NULL; its sessions DELETED (EC-J8-37); legal name [deleted] '
  'and the other brand profile columns NULL, its tagline included (0349), its list rows deleted, '
  'its contact details NULL (0202); '
  'its logo objects to purging and its daily Storage usage deleted (0204); its field revisions '
  'deleted, the texts of its review entries emptied and an open entry withdrawn (0207); its '
  'creator storefront kept (keys, alias, country), suspended, not searchable, the rest emptied, its '
  'lists, derived rows, exact audience, refused sectors and metrics history deleted, its identity '
  'emptied, its network lines kept with handle, pseudonym, URL, figures and date emptied, nothing '
  'derived again (0219); its verification requests kept, open ones cancelled (their evidence to '
  'purging by the trigger of 0223), message, internal comment and lock emptied, its ownership codes '
  'deleted, its holding badges revoked account_closed and every badge without handle (''[deleted]'') '
  'nor platform reference, its remaining evidence to purging, its internal block deleted (0226); '
  'the opening comment of its requests, the message of its withdrawal requests, the texts of its '
  'contests and entries of queue 6 emptied (texts_erased_at), an open contest or entry withdrawn '
  'account_erased and its lock cleared, no register line (0235); its visuals to purging at once, '
  'their caption, internal comment and statement link emptied, its statements of RG83 and its '
  'creator revisions deleted, the texts of its entries of queue 2 emptied and an open one withdrawn '
  '(0245); its campaigns kept, closed, erased_at written, their free texts, internal reference and '
  'total budget emptied, their key messages deleted, codes, dates, band and declaration kept, no '
  'register line (0306); its entries of queue 7 kept, an open one withdrawn, their lock cleared, '
  'their message, comment and opinion emptied (texts_erased_at), the free texts of its snapshots '
  'emptied (null, keyMessages []), hash kept, the values and comment of its interventions emptied '
  '(0310); the photos of its campaigns to purging at once, their place freed (0340); its reads of '
  'the open campaigns deleted (0314); its searches, impressions and their '
  'reasons, its exposure, its shortlists and its place in any shortlist, every block of a pair it '
  'belongs to deleted (0318); its openings of a profile, as a brand or as the creator opened, and '
  'its requests for a selection deleted (0325), with their joined creators, and every joined line '
  'naming it (0338); addresses replaced by the marker in '
  'email_change_requests (open ones cancelled account_deleted), '
  'email_delivery_incidents, code_delivery_reports (message cleared), transactional_sends, '
  'member_invitations; cleared in brevo_inbound_events; exports purged; an open access request '
  'closed retiree_par_le_demandeur with privacy.request_completed (EC-DZ-4); account.deleted to '
  'brevo_contact and apollo_contact (P0, ids, account.deleted:<account>); privacy.erasure_completed '
  'to brevo_transactional (P1, ids, privacy.erasure_completed:<request>); account.anonymized '
  '{request_id}; since 0411 (modele §11): its drafts deleted, the texts of its submissions emptied '
  '(erased_at), an introduction not revealed in pending_review, in_review or approved expired '
  '(advertiser_suspended for a brand, creator_unavailable for a creator), expiry_neutral queued to the '
  'other party when it saw it and is active, the free comments of its introductions emptied, a '
  'revealed one kept as is, every open, active or paused conversation of its introductions or direct '
  'to it closed compte_supprime by the owner agent, party.account_deleted {side} in common, '
  'introduction.expired {from_status, expiry_reason} and conversation.closed {reason_code} before '
  'account.anonymized; returns (erasure, auth_user_id) for the GoTrue deletion after the commit. SECURITY '
  'DEFINER owned by influx_privacy_definer, empty search_path; EXECUTE for influx_privacy ONLY. Since '
  '0458 (SAD-04): step 3 duodecies, its audience sharing consents turned false (one erasure event '
  'each), its connections kept, pseudonymised (deleted:<id>, handle, name, URL emptied) and '
  'disconnected account_erased (one connection_history line each one not yet disconnected), its '
  'pending jobs but revocation_cleanup cancelled and one revocation_cleanup job per connection (the '
  'worker wipes the tokens after the commit), its account and audience snapshots and its contents '
  'deleted; the history and the consent log kept; social.audience_consent_changed {networkCode, '
  'dimensions, source erasure} per line before account.anonymized.';

reset role;
revoke create on schema privacy from influx_privacy_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_privacy_definer', current_user);
end
$$;

-- 5. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  v_fn         record;
  c_dynamic    constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_forbidden  constant text :=
    'account|email|phone|contact|address|postal|city|legal|amount|currency|budget|commission|website';
  c_never      constant text :=
    'creator_identities|creator_audience_|creator_network_metrics_history|creator_refused_sectors'
    || '|creator_public_|contact_email|contact_phone|contact_url|email|phone';
begin
  -- owners, modes, empty search_path, exact EXECUTE grantees
  for v_fn in
    select * from (values
      ('privacy.export_document(uuid, text[], jsonb)', 'influx_privacy_definer', false, ''),
      ('privacy.execute_request(uuid, jsonb)', 'influx_privacy_definer', true, 'influx_privacy'),
      ('matching.read_revealed_audience(uuid)', 'influx_intro_owner', true, 'influx_advertiser')
    ) as f(sig, owner, definer, grantees)
  loop
    if (select p.proowner::regrole::text from pg_catalog.pg_proc p
         where p.oid = v_fn.sig::regprocedure) <> v_fn.owner then
      raise exception '0458: % is not owned by %', v_fn.sig, v_fn.owner;
    end if;
    if (select p.prosecdef from pg_catalog.pg_proc p where p.oid = v_fn.sig::regprocedure)
       <> v_fn.definer then
      raise exception '0458: % has the wrong security mode', v_fn.sig;
    end if;
    if not exists (select 1 from pg_catalog.pg_proc p
                    where p.oid = v_fn.sig::regprocedure
                      and p.proconfig = array['search_path=""']) then
      raise exception '0458: % has no empty search_path', v_fn.sig;
    end if;
    if coalesce((select pg_catalog.string_agg(a.grantee::regrole::text, ','
                                              order by a.grantee::regrole::text)
                   from pg_catalog.pg_proc p,
                        aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where p.oid = v_fn.sig::regprocedure and a.privilege_type = 'EXECUTE'
                    and a.grantee <> p.proowner), '') <> v_fn.grantees then
      raise exception '0458: % is executable by another role than %', v_fn.sig, v_fn.grantees;
    end if;
  end loop;

  -- the door: stable, no dynamic SQL; its columns never name an account, a contact field nor an
  -- amount; its body never names layer N, the declared audience, the projection nor a coordinate
  if not exists (select 1 from pg_catalog.pg_proc p
                  where p.oid = 'matching.read_revealed_audience(uuid)'::regprocedure
                    and p.provolatile = 's'
                    and p.prosrc !~* c_dynamic
                    and p.prosrc !~* c_never) then
    raise exception '0458: read_revealed_audience is volatile, dynamic or names a layer it never opens';
  end if;
  if exists (select 1
               from pg_catalog.pg_proc p,
                    rows from (pg_catalog.unnest(p.proargnames),
                               pg_catalog.unnest(p.proargmodes)) as a (name, mode)
              where p.oid = 'matching.read_revealed_audience(uuid)'::regprocedure
                and a.mode = 't'
                and a.name ~* c_forbidden) then
    raise exception '0458: read_revealed_audience serves an account, a contact field or an amount';
  end if;

  -- the new key and step are in the recreated bodies
  if position('''audience_sharing_consent_events''' in pg_catalog.pg_get_functiondef(
                'privacy.export_document(uuid, text[], jsonb)'::regprocedure)) = 0 then
    raise exception '0458: the export does not serve the social data';
  end if;
  if position('''revocation_cleanup:''' in pg_catalog.pg_get_functiondef(
                'privacy.execute_request(uuid, jsonb)'::regprocedure)) = 0
     or position('''account_erased''' in pg_catalog.pg_get_functiondef(
                'privacy.execute_request(uuid, jsonb)'::regprocedure)) = 0 then
    raise exception '0458: the erasure does not reach the social connections';
  end if;

  -- modele §6: the export and the erasure never touch a token nor an OAuth state, never the metrics of
  -- a content directly
  if exists (select 1
               from (values ('social.oauth_tokens'), ('social.oauth_states'),
                            ('social.content_metric_snapshots'), ('social.providers'),
                            ('social.quota_usage_buckets')) t (name)
              where pg_catalog.has_table_privilege('influx_privacy_definer', t.name,
                      'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                 or pg_catalog.has_any_column_privilege('influx_privacy_definer', t.name,
                      'SELECT, INSERT, UPDATE, REFERENCES')) then
    raise exception '0458: influx_privacy_definer holds a right on a token, a state or a metric';
  end if;
  -- what is kept is never rewritten nor deleted: the connections, the history, the consent log
  if has_table_privilege('influx_privacy_definer', 'social.connections', 'DELETE')
     or has_table_privilege('influx_privacy_definer', 'social.connection_history', 'DELETE')
     or has_any_column_privilege('influx_privacy_definer', 'social.connection_history', 'UPDATE')
     or has_table_privilege('influx_privacy_definer', 'social.audience_sharing_consent_events',
                            'DELETE')
     or has_any_column_privilege('influx_privacy_definer', 'social.audience_sharing_consent_events',
                                 'UPDATE')
     or has_column_privilege('influx_privacy_definer', 'social.audience_sharing_consent_events',
                             'request_id', 'SELECT')
     or has_table_privilege('influx_privacy_definer', 'social.audience_sharing_consents', 'DELETE')
     or has_table_privilege('influx_privacy_definer', 'social.sync_jobs', 'DELETE') then
    raise exception '0458: influx_privacy_definer may delete or rewrite what is kept';
  end if;
  -- every write policy of section 1 names an account already deleted
  if exists (select 1 from pg_catalog.pg_policies p
              where p.schemaname = 'social'
                and p.policyname like '%\_privacy\_definer\_%'
                and p.cmd in ('INSERT', 'UPDATE', 'DELETE')
                and (p.roles <> array['influx_privacy_definer']::name[]
                     or coalesce(p.with_check, p.qual) not like '%status = ''deleted''%'
                     or (p.cmd = 'UPDATE' and p.qual not like '%status = ''deleted''%'))) then
    raise exception '0458: a write policy of influx_privacy_definer is not gated on an erased account';
  end if;

  -- modele §4: influx_intro_owner holds no table right in social; the advertiser nothing on social nor
  -- on profiles.creator_%
  if exists (select 1
               from pg_catalog.pg_class c
               join pg_catalog.pg_namespace n on n.oid = c.relnamespace
              where n.nspname = 'social' and c.relkind in ('r', 'p', 'v', 'm')
                and (pg_catalog.has_table_privilege('influx_intro_owner', c.oid,
                       'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                     or pg_catalog.has_any_column_privilege('influx_intro_owner', c.oid,
                          'SELECT, INSERT, UPDATE, REFERENCES'))) then
    raise exception '0458: influx_intro_owner holds a table right in social';
  end if;
  if has_schema_privilege('influx_advertiser', 'social', 'USAGE')
     or exists (select 1
                  from pg_catalog.pg_class c
                  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
                 where n.nspname = 'profiles' and c.relname like 'creator\_%'
                   and c.relkind in ('r', 'p', 'v', 'm')
                   and pg_catalog.has_any_column_privilege('influx_advertiser', c.oid,
                         'SELECT, INSERT, UPDATE, REFERENCES')) then
    raise exception '0458: influx_advertiser holds a right on social or on profiles.creator_%%';
  end if;

  -- modele §7, T9.6-O: no role reached from influx_advertiser, door after door, executes a function of
  -- influx_social_definer nor of influx_verification_definer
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
    raise exception '0458: the advertiser reaches influx_social_definer or influx_verification_definer';
  end if;

  -- no owner left with CREATE; no BYPASSRLS nor SUPERUSER
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'matching', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_privacy_definer', 'privacy', 'CREATE') then
    raise exception '0458: an owner kept CREATE';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname in ('influx_intro_owner', 'influx_privacy_definer')
                and (r.rolbypassrls or r.rolsuper)) then
    raise exception '0458: an owner holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
