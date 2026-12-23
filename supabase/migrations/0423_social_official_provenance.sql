-- =============================================================================
-- 0423_social_official_provenance
-- -----------------------------------------------------------------------------
-- SAC line 06 (jalons/sac/modele.md §1 to §5, D114 to D127): the official provenance of the
-- verification badges. A connection of the Lot 6.1 (social.connections, 0413) and its synced
-- snapshot (social.account_snapshots, 0414) grant, renew and end two OFFICIAL badges of the line:
-- « Compte vérifié » (evidence oauth_official, no expiry) and « Audience vérifiée » (evidence
-- official_api, expiry = the snapshot's retention_expires_at). The manual badges (public_profile,
-- native_dashboard, domain_and_registry) are never touched by the official doors, and the brand
-- and Brevo readers keep seeing the manual badges only (modele §4).
--
-- Objects (modele §5, in this order):
--   1. verification.badges: request_id and granted_by_account_id nullable; new checks
--      badges_official_origin and badges_official_ref; replaced checks badges_evidence_source,
--      badges_audience_figures, badges_observed_handle; badges_holding_unique gains the key
--      (evidence_source in ('oauth_official','official_api')): one manual and one official badge
--      may hold the same (account, line, level).
--   2. influx_verification_definer: UPDATE of the observed figures and period, the declared figures
--      at the decision, observed_handle_at_decision, observed_platform_account_ref, expires_at and
--      findings_erased_at (the renewal in place and the immediate erasure of an official badge).
--   3. Policies badges_verification_definer_insert_official and badges_verification_definer_official
--      (UPDATE to active, to_refresh or expired); badges_creator_search_definer_select (0319),
--      badges_identity_definer_select_audience_0225 (0225) replaced with the filter evidence_source
--      in ('public_profile','native_dashboard'), badges_leads_definer_select (0227) with the three
--      manual sources (EC-SAC-06-7).
--   4. Doors: social.apply_official_projection(uuid, bigint) (influx_social_definer, EXECUTE
--      influx_worker), verification.apply_official_account(uuid, text, text, text) and
--      verification.apply_official_audience(uuid, timestamptz, bigint, integer, bigint, timestamptz)
--      (influx_verification_definer, EXECUTE influx_social_definer); the trigger function
--      social.on_connection_status_change() and its trigger AFTER INSERT OR UPDATE OF status ON
--      social.connections; ops.run_badge_lifecycle replaced (branch e; the officials out of b to d,
--      never an e-mail nor a lead.updated for an official badge).
--   5. audit.event_types: verification.official_granted, social.declared_gap_detected (AL68).
--   6. The reprise of the live connections (no-op on an empty base).
--   7. SAC fix-3 (SACS-2): verification.track_identifier_change() re-created on the manual
--      « Compte vérifié » only, the trigger badges_restore_reconfirmed_audience re-created without the
--      official inserts (section 4.4).
--   No figures_source widened (SAC 05 note). No column of Couche A, no creator_public_networks, no
--   metrics_history, no creator_social_accounts written. engagement_band is not unlocked.
--
-- I-4 rights summary (security-reviewed: marker at the grouped review):
--   - ZERO new right for influx_advertiser, influx_creator, influx_agent, influx_admin;
--   - influx_worker: EXECUTE social.apply_official_projection only;
--   - influx_social_definer: USAGE verification, EXECUTE the two verification doors;
--   - influx_verification_definer: USAGE social, SELECT (id, account_id, social_account_id,
--     network_code, status, external_account_id) on social.connections (policy using true), the
--     UPDATE columns of point 2, three policies on verification.badges;
--   - influx_maintenance_definer: SELECT (evidence_source) on verification.badges (branch e, the
--     officials out of b to d);
--   - influx_creator_verification_definer: SELECT (evidence_source) on verification.badges (SAC
--     fix-3, right (a) chosen by the founder on 2026-12-22: track_identifier_change keeps the
--     official badges out of queue 6; its policy badges_creator_verification_definer_select, 0222,
--     unchanged).
--   Every door: SECURITY DEFINER, search_path = '', no dynamic SQL, REVOKE then targeted GRANT.
--
-- Micro-gaps (EC):
--   EC-SAC-06-1  badges_verification_definer_select_official (SELECT of the official rows, no
--                self-exclusion): the policies of influx_verification_definer hide the caller's own
--                rows (0224), and the disconnection by the creator himself
--                (social.disconnect_own_connection) must expire and erase his official badges; an
--                UPDATE ... RETURNING needs a SELECT policy. Not named in modele §5.
--   EC-SAC-06-2  in the creator's own session (social.complete_oauth_connection) the line is not
--                visible to influx_verification_definer (0224 self-exclusion): the official
--                « Compte vérifié » is granted by the first sync (worker session), never at the
--                OAuth callback.
--   EC-SAC-06-3  the conflict escalates the winner's request only when it was not escalated yet
--                (one journal line, not one per sync); an official winner has no request: nothing
--                escalated, nothing granted.
--   EC-SAC-06-4  an official « Compte vérifié » inserted fires the triggers of the manual ones
--                (withdraw_superseded_disputes, open_review_after_ownership): the official badge
--                proves the ownership (modele §1). Revoked for restore_reconfirmed_audience by SAC
--                fix-3 (SACS-2): its trigger badges_restore_reconfirmed_audience skips an official
--                insert (section 4.4), a manual audience to_reconfirm is never raised by an official
--                badge (fiche invariant 9); track_identifier_change opens queue 6 on the manual
--                « Compte vérifié » only (right (a), I-4 summary).
--   EC-SAC-06-5  influx_verification_definer reads social.connections.external_account_id: the
--                official audience carries observed_platform_account_ref = the connection's ref.
--   EC-SAC-06-6  badges_official_ref binds the holding official badges only: the account erasure
--                (privacy.execute_request, 0411) revokes the holding badges and clears their
--                reference without findings_erased_at; their figures go with the purge of the ended
--                badges (ops.purge_verification_findings), as for a manual badge.
--   EC-SAC-06-7  badges_leads_definer_select keeps the three manual sources of 0221 (modele §4
--                « Brevo ne voit que le manuel »): the brand badge domain_and_registry stays read by
--                leads.read_verified_badge (n1 of a brand).
--
-- ROLLBACK (before any official badge): re-create verification.track_identifier_change() and the
-- trigger badges_restore_reconfirmed_audience as in 0233, revoke SELECT (evidence_source) on
-- verification.badges from influx_creator_verification_definer; drop trigger
-- connections_official_status on social.connections; drop the four functions of point 4 and re-create ops.run_badge_lifecycle as in
-- 0230 (influx_maintenance_definer window); drop the three new policies and re-create the three
-- replaced as in 0319, 0225, 0227; revoke the grants of points 2 and the I-4 summary; drop policy
-- connections_verification_definer_select; re-create badges_holding_unique, badges_evidence_source,
-- badges_audience_figures (0230) and badges_observed_handle as in 0221, drop badges_official_origin
-- and badges_official_ref, set request_id and granted_by_account_id NOT NULL; delete the two
-- audit.event_types codes (possible only while no line references them).
-- =============================================================================

-- 5. Two audit.event_types codes (modele §1, §3) ------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('verification.official_granted', 'verification', 'verification_badge', 'info',      'exported'),
  ('social.declared_gap_detected',  'social',       'social_connection',  'sensitive', 'excluded_security')
on conflict (code) do nothing;

-- 1. verification.badges: the official provenance (modele §1) -----------------------------------------

alter table verification.badges alter column request_id drop not null;
alter table verification.badges alter column granted_by_account_id drop not null;

-- the sources of each level: the manual ones (0221) and the official ones
alter table verification.badges drop constraint if exists badges_evidence_source;
alter table verification.badges
  add constraint badges_evidence_source
  check ((level = 'account_verified' and evidence_source in ('public_profile', 'oauth_official'))
         or (level = 'audience_verified' and evidence_source in ('native_dashboard', 'official_api'))
         or (level = 'brand_verified' and evidence_source = 'domain_and_registry'));

-- a manual badge has a request and an agent, an official one no request (and no agent, by its
-- insert policy badges_verification_definer_insert_official)
alter table verification.badges drop constraint if exists badges_official_origin;
alter table verification.badges
  add constraint badges_official_origin
  check ((request_id is null) = (evidence_source in ('oauth_official', 'official_api'))
         and (granted_by_account_id is not null
              or evidence_source in ('oauth_official', 'official_api')));

-- a holding official badge carries the platform reference of its connection (EC-SAC-06-6: an ended
-- one may lose it, as the account erasure of privacy.execute_request revokes and clears it)
alter table verification.badges drop constraint if exists badges_official_ref;
alter table verification.badges
  add constraint badges_official_ref
  check (evidence_source not in ('oauth_official', 'official_api')
         or findings_erased_at is not null
         or state not in ('active', 'to_refresh', 'to_reconfirm')
         or observed_platform_account_ref is not null);

-- the official audience: followers, posts and period (comments may be NULL, no declared figure
-- required); the manual one as in 0230
alter table verification.badges drop constraint if exists badges_audience_figures;
alter table verification.badges
  add constraint badges_audience_figures
  check (level <> 'audience_verified'
         or findings_erased_at is not null
         or (evidence_source = 'official_api'
             and observed_followers is not null and observed_posts_last_30_days is not null
             and observed_period_start is not null and observed_period_end is not null)
         or (evidence_source = 'native_dashboard'
             and observed_followers is not null and observed_posts_last_30_days is not null
             and observed_avg_comments is not null and observed_period_start is not null
             and observed_period_end is not null and declared_posts_at_decision is not null
             and declared_comments_at_decision is not null));

-- the handle: none for a brand; required for a manual network badge; external_handle or NULL for an
-- official one
alter table verification.badges drop constraint if exists badges_observed_handle;
alter table verification.badges
  add constraint badges_observed_handle
  check ((level = 'brand_verified' and observed_handle_at_decision is null)
         or (level <> 'brand_verified'
             and (observed_handle_at_decision is not null
                  or evidence_source in ('oauth_official', 'official_api'))));

-- one manual and one official badge per (account, line, level) at most
drop index if exists verification.badges_holding_unique;
create unique index badges_holding_unique
  on verification.badges
     (account_id, coalesce(social_account_id, '00000000-0000-0000-0000-000000000000'::uuid), level,
      (evidence_source in ('oauth_official', 'official_api')))
  where state in ('active', 'to_refresh', 'to_reconfirm');

-- 2. Rights (I-4 summary) ------------------------------------------------------------------------------

grant update (observed_followers, observed_posts_last_30_days, observed_avg_comments,
              observed_engagement_bp, observed_platform_account_ref, observed_period_start,
              observed_period_end, declared_followers_at_decision, declared_posts_at_decision,
              declared_comments_at_decision, declared_engagement_bp_at_decision,
              observed_handle_at_decision, expires_at, findings_erased_at)
   on verification.badges to influx_verification_definer;

grant select (evidence_source) on verification.badges to influx_maintenance_definer;

-- SAC fix-3 (SACS-2), right (a) chosen by the founder on 2026-12-22: the trigger
-- verification.track_identifier_change() (section 4.4) keeps the official badges out of queue 6
grant select (evidence_source) on verification.badges to influx_creator_verification_definer;

grant usage on schema social to influx_verification_definer;
grant select (id, account_id, social_account_id, network_code, status, external_account_id)
   on social.connections to influx_verification_definer;
drop policy if exists connections_verification_definer_select on social.connections;
create policy connections_verification_definer_select on social.connections
  for select to influx_verification_definer
  using (true);

grant usage on schema verification to influx_social_definer;

-- 3. Policies of verification.badges (modele §4, §5 point 3) -------------------------------------------

drop policy if exists badges_verification_definer_insert_official on verification.badges;
create policy badges_verification_definer_insert_official on verification.badges
  for insert to influx_verification_definer
  with check (evidence_source in ('oauth_official', 'official_api')
              and request_id is null
              and granted_by_account_id is null
              and dispute_id is null
              and state = 'active');

drop policy if exists badges_verification_definer_official on verification.badges;
create policy badges_verification_definer_official on verification.badges
  for update to influx_verification_definer
  using (evidence_source in ('oauth_official', 'official_api')
         and state in ('active', 'to_refresh', 'to_reconfirm')
         and findings_erased_at is null)
  with check (evidence_source in ('oauth_official', 'official_api')
              and state in ('active', 'to_refresh', 'expired'));

-- EC-SAC-06-1: the official rows, visible to their doors in the member's own session too
drop policy if exists badges_verification_definer_select_official on verification.badges;
create policy badges_verification_definer_select_official on verification.badges
  for select to influx_verification_definer
  using (evidence_source in ('oauth_official', 'official_api'));

-- the brand (search) and Brevo (leads, identity) see the manual badges only
drop policy if exists badges_creator_search_definer_select on verification.badges;
create policy badges_creator_search_definer_select on verification.badges
  for select to influx_creator_search_definer
  using (level in ('account_verified', 'audience_verified')
         and state in ('active', 'to_refresh')
         and evidence_source in ('public_profile', 'native_dashboard')
         and exists (select 1 from profiles.creator_public_profiles p
                      where p.account_id = badges.account_id
                        and p.status = 'published' and p.is_searchable));

drop policy if exists badges_identity_definer_select_audience_0225 on verification.badges;
create policy badges_identity_definer_select_audience_0225 on verification.badges
  for select to influx_identity_definer
  using (level = 'audience_verified'
         and evidence_source in ('public_profile', 'native_dashboard')
         and exists (select 1 from identity.account_roles r
                      where r.account_id = badges.account_id and r.role = 'creator'));

-- EC-SAC-06-7: the three manual sources, the brand badge (domain_and_registry) included
drop policy if exists badges_leads_definer_select on verification.badges;
create policy badges_leads_definer_select on verification.badges
  for select to influx_leads_definer
  using (evidence_source in ('public_profile', 'native_dashboard', 'domain_and_registry')
         and exists (select 1 from identity.accounts a
                      where a.id = badges.account_id and a.status <> 'deleted'));

-- 4.1 The two verification doors, as influx_verification_definer (03 P7 rule 5) -----------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_verification_definer', current_user);
end
$$;
grant create on schema verification to influx_verification_definer;
set role influx_verification_definer;

create or replace function verification.apply_official_account(
  p_social_account_id  uuid,
  p_status             text,
  p_platform_ref       text,
  p_handle             text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_line    record;
  v_row     record;
  v_winner  record;
  v_handle  text;
  v_badge   uuid;
begin
  if p_social_account_id is null or p_status is null then
    return;
  end if;

  -- the connection ended: the official badges of the line expire, their findings erased now
  if p_status in ('disconnected', 'revoked', 'suspended_by_admin') then
    for v_row in
      update verification.badges b
         set state                              = 'expired',
             observed_followers                 = null,
             observed_posts_last_30_days        = null,
             observed_avg_comments              = null,
             observed_engagement_bp             = null,
             observed_period_start              = null,
             observed_period_end                = null,
             declared_followers_at_decision     = null,
             declared_posts_at_decision         = null,
             declared_comments_at_decision      = null,
             declared_engagement_bp_at_decision = null,
             observed_platform_account_ref      = null,
             observed_handle_at_decision        = '[deleted]',
             findings_erased_at                 = pg_catalog.now()
       where b.social_account_id = p_social_account_id
         and b.evidence_source in ('oauth_official', 'official_api')
         and b.state in ('active', 'to_refresh', 'to_reconfirm')
         and b.findings_erased_at is null
      returning b.id, b.level
    loop
      perform audit.append('verification.badge_expired', 'verification_badge', v_row.id,
                           pg_catalog.jsonb_build_object('level', v_row.level,
                                                         'cause', 'official_disconnected'));
    end loop;
    return;
  end if;

  -- the connection must be renewed: the official audience waits, the account badge is kept
  if p_status in ('reauth_required', 'external_unavailable') then
    for v_row in
      update verification.badges b
         set state = 'to_refresh'
       where b.social_account_id = p_social_account_id
         and b.level = 'audience_verified'
         and b.evidence_source = 'official_api'
         and b.state = 'active'
      returning b.id, b.level
    loop
      perform audit.append('verification.badge_to_refresh', 'verification_badge', v_row.id,
                           pg_catalog.jsonb_build_object('level', v_row.level,
                                                         'cause', 'official_reauth'));
    end loop;
    return;
  end if;

  if p_status not in ('connected', 'partial_scopes') then
    return;
  end if;

  -- the line of an active account (EC-SAC-06-2: invisible in the member's own session)
  select s.id, s.account_id, s.network_code into v_line
    from profiles.creator_social_accounts s
    join identity.accounts a on a.id = s.account_id
   where s.id = p_social_account_id and a.status = 'active';
  if not found then
    return;
  end if;

  -- the reference of the platform, as the badge stores it (badges_platform_account_ref)
  if p_platform_ref is null or pg_catalog.char_length(p_platform_ref) > 100
     or p_platform_ref !~ '[^[:space:]]' or p_platform_ref ~ '[[:cntrl:]]' then
    return;
  end if;
  v_handle := case when pg_catalog.char_length(p_handle) <= 100
                        and p_handle ~ '[^[:space:]]' and p_handle !~ '[[:cntrl:]]'
                   then p_handle end;

  -- an official « Compte vérifié » already holds the line
  if exists (select 1 from verification.badges b
              where b.account_id = v_line.account_id and b.social_account_id = v_line.id
                and b.level = 'account_verified' and b.evidence_source = 'oauth_official'
                and b.state in ('active', 'to_refresh', 'to_reconfirm')) then
    return;
  end if;

  -- the latest « Compte vérifié » of the line was withdrawn: never granted back by a connection
  if (select b.state::text
        from verification.badges b
       where b.account_id = v_line.account_id and b.social_account_id = v_line.id
         and b.level = 'account_verified'
       order by b.granted_at desc, b.id desc
       limit 1) = 'revoked' then
    return;
  end if;

  -- another account holds the same reference or handle: its request escalated, nothing granted
  select b.request_id into v_winner
    from verification.badges b
   where b.account_id <> v_line.account_id
     and b.network_code = v_line.network_code
     and b.level = 'account_verified'
     and b.state in ('active', 'to_refresh', 'to_reconfirm')
     and (b.observed_platform_account_ref = p_platform_ref
          or (v_handle is not null
              and verification.normalize_handle(b.observed_handle_at_decision)
                    = verification.normalize_handle(v_handle)))
   order by b.granted_at, b.id
   limit 1;
  if found then
    if v_winner.request_id is not null then
      update verification.verification_requests r
         set escalated_at = pg_catalog.now()
       where r.id = v_winner.request_id and r.escalated_at is null;
      if found then
        perform audit.append('verification.escalated', 'verification_request', v_winner.request_id,
                             pg_catalog.jsonb_build_object('level', 'account_verified',
                                                           'cause', 'oauth_conflict'));
      end if;
    end if;
    return;
  end if;

  insert into verification.badges
    (account_id, social_account_id, network_code, level, granted_at, evidence_source,
     observed_handle_at_decision, observed_platform_account_ref)
  values
    (v_line.account_id, v_line.id, v_line.network_code, 'account_verified', pg_catalog.now(),
     'oauth_official', v_handle, p_platform_ref)
  on conflict do nothing
  returning id into v_badge;
  if v_badge is not null then
    perform audit.append('verification.official_granted', 'verification_badge', v_badge,
                         pg_catalog.jsonb_build_object('level', 'account_verified',
                                                       'network_code', v_line.network_code));
  end if;
end
$$;

comment on function verification.apply_official_account(uuid, text, text, text) is
  'SAC 06 (0423; sac/modele.md §1, §2): the official « Compte vérifié » of a line from the status of '
  'its connection. connected|partial_scopes: granted (evidence oauth_official, no request, no agent, '
  'no expiry, ref = external_account_id, handle = external_handle or NULL; '
  'verification.official_granted {level, network_code}) unless an official one holds the line, the '
  'latest account badge of the line is revoked, the account is not active, or another account holds '
  'the same ref or handle (its request escalated once, verification.escalated {level, cause '
  'oauth_conflict}). reauth_required|external_unavailable: the official audience active -> '
  'to_refresh (badge_to_refresh, cause official_reauth). disconnected|revoked|suspended_by_admin: the '
  'official badges of the line expired, findings erased now (badge_expired, cause '
  'official_disconnected). Never a manual badge, never raises on a business condition. SECURITY '
  'DEFINER owned by influx_verification_definer, empty search_path; EXECUTE for '
  'influx_social_definer only.';

create or replace function verification.apply_official_audience(
  p_connection_id  uuid,
  p_collected_at   timestamptz,
  p_followers      bigint,
  p_posts          integer,
  p_avg_comments   bigint,
  p_expires_at     timestamptz
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_conn       record;
  v_line       record;
  v_account    record;
  v_badge      record;
  v_exists     boolean;
  v_threshold  integer;
  v_end        date;
  v_before     text[] := '{}'::text[];
  v_after      text[] := '{}'::text[];
  v_new        text[] := '{}'::text[];
  v_metric     text;
  v_id         uuid;
begin
  if p_connection_id is null or p_collected_at is null
     or p_followers is null or p_posts is null or p_followers < 0 or p_posts < 0
     or p_avg_comments < 0
     or p_expires_at is null or p_expires_at <= pg_catalog.now() then
    return;
  end if;

  select c.id, c.account_id, c.social_account_id, c.network_code, c.status, c.external_account_id
    into v_conn
    from social.connections c
   where c.id = p_connection_id;
  if not found then
    return;
  end if;
  if v_conn.status not in ('connected', 'partial_scopes') then
    return;
  end if;

  select s.id, s.account_id, s.network_code, s.followers_count, s.posts_last_30_days,
         s.avg_comments_per_post
    into v_line
    from profiles.creator_social_accounts s
    join identity.accounts a on a.id = s.account_id
   where s.id = v_conn.social_account_id and s.account_id = v_conn.account_id
     and a.status = 'active';
  if not found then
    return;
  end if;

  -- an active official « Compte vérifié » of the same reference holds the line
  select b.observed_handle_at_decision as handle into v_account
    from verification.badges b
   where b.account_id = v_line.account_id and b.social_account_id = v_line.id
     and b.level = 'account_verified' and b.evidence_source = 'oauth_official'
     and b.state = 'active'
     and b.observed_platform_account_ref = v_conn.external_account_id
   limit 1;
  if not found then
    return;
  end if;

  -- the handle of the line in doubt (queue 6): never an audience (0233 guard)
  if exists (select 1 from verification.identifier_change_reviews r
              where r.account_id = v_line.account_id and r.social_account_id = v_line.id
                and r.state = 'open') then
    return;
  end if;

  select (s.value)::integer into v_threshold
    from backoffice.operational_settings s where s.key = 'figures_gap_alert_percent';

  select b.id, b.observed_followers, b.observed_avg_comments, b.declared_followers_at_decision,
         b.declared_comments_at_decision
    into v_badge
    from verification.badges b
   where b.account_id = v_line.account_id and b.social_account_id = v_line.id
     and b.level = 'audience_verified' and b.evidence_source = 'official_api'
     and b.state in ('active', 'to_refresh', 'to_reconfirm')
     for update of b;
  v_exists := found;

  -- AL68 (modele §3): abs(d - o) * 100 > p * greatest(o, 1), both known; before and after
  if v_threshold is not null then
    if v_exists and v_badge.declared_followers_at_decision is not null
       and v_badge.observed_followers is not null
       and pg_catalog.abs(v_badge.declared_followers_at_decision::numeric
                          - v_badge.observed_followers::numeric) * 100
           > v_threshold * greatest(v_badge.observed_followers, 1) then
      v_before := pg_catalog.array_append(v_before, 'followers_count'::text);
    end if;
    if v_exists and v_badge.declared_comments_at_decision is not null
       and v_badge.observed_avg_comments is not null
       and pg_catalog.abs(v_badge.declared_comments_at_decision::numeric
                          - v_badge.observed_avg_comments::numeric) * 100
           > v_threshold * greatest(v_badge.observed_avg_comments, 1) then
      v_before := pg_catalog.array_append(v_before, 'avg_comments_per_post'::text);
    end if;
    if v_line.followers_count is not null
       and pg_catalog.abs(v_line.followers_count::numeric - p_followers::numeric) * 100
           > v_threshold * greatest(p_followers, 1) then
      v_after := pg_catalog.array_append(v_after, 'followers_count'::text);
    end if;
    if v_line.avg_comments_per_post is not null and p_avg_comments is not null
       and pg_catalog.abs(v_line.avg_comments_per_post::numeric - p_avg_comments::numeric) * 100
           > v_threshold * greatest(p_avg_comments, 1) then
      v_after := pg_catalog.array_append(v_after, 'avg_comments_per_post'::text);
    end if;
    foreach v_metric in array v_after loop
      if not (v_metric = any (v_before)) then
        v_new := pg_catalog.array_append(v_new, v_metric);
      end if;
    end loop;
  end if;

  v_end := (p_collected_at at time zone 'UTC')::date;

  if v_exists then
    update verification.badges b
       set state                         = 'active',
           observed_followers            = p_followers,
           observed_posts_last_30_days   = p_posts,
           observed_avg_comments         = p_avg_comments,
           observed_period_start         = v_end - 30,
           observed_period_end           = v_end,
           declared_followers_at_decision = v_line.followers_count,
           declared_posts_at_decision    = v_line.posts_last_30_days,
           declared_comments_at_decision = v_line.avg_comments_per_post,
           observed_handle_at_decision   = v_account.handle,
           observed_platform_account_ref = v_conn.external_account_id,
           expires_at                    = p_expires_at
     where b.id = v_badge.id;
  else
    insert into verification.badges
      (account_id, social_account_id, network_code, level, granted_at, evidence_source,
       observed_followers, observed_posts_last_30_days, observed_avg_comments,
       observed_period_start, observed_period_end, declared_followers_at_decision,
       declared_posts_at_decision, declared_comments_at_decision, observed_handle_at_decision,
       observed_platform_account_ref, expires_at)
    values
      (v_line.account_id, v_line.id, v_line.network_code, 'audience_verified', pg_catalog.now(),
       'official_api', p_followers, p_posts, p_avg_comments, v_end - 30, v_end,
       v_line.followers_count, v_line.posts_last_30_days, v_line.avg_comments_per_post,
       v_account.handle, v_conn.external_account_id, p_expires_at)
    on conflict do nothing
    returning id into v_id;
    if v_id is null then
      return;
    end if;
    perform audit.append('verification.official_granted', 'verification_badge', v_id,
                         pg_catalog.jsonb_build_object('level', 'audience_verified',
                                                       'network_code', v_line.network_code));
  end if;

  -- the gap journaled on its entry only, never a value nor a handle
  if pg_catalog.cardinality(v_new) > 0 then
    perform audit.append('social.declared_gap_detected', 'social_connection', p_connection_id,
                         pg_catalog.jsonb_build_object('network_code', v_line.network_code,
                                                       'metrics', pg_catalog.to_jsonb(v_new),
                                                       'threshold_percent', v_threshold));
  end if;
end
$$;

comment on function verification.apply_official_audience(uuid, timestamptz, bigint, integer, bigint, timestamptz) is
  'SAC 06 (0423; sac/modele.md §1 to §3): the official « Audience vérifiée » of a connection at each '
  'sync. Only for a connection connected|partial_scopes of an active account whose line holds an '
  'active official « Compte vérifié » of the same reference, followers and posts known, an expiry '
  'ahead, no queue-6 entry open: inserted (verification.official_granted {level, network_code}) or '
  'renewed in place (observed figures, period J-30..J in UTC, declared figures of the line, expiry '
  '= the snapshot retention, active); observed_engagement_bp stays NULL. AL68: '
  'social.declared_gap_detected {network_code, metrics, threshold_percent} on the connection when a '
  'gap (figures_gap_alert_percent) enters, never a value. Never a manual badge, never raises on a '
  'business condition. SECURITY DEFINER owned by influx_verification_definer, empty search_path; '
  'EXECUTE for influx_social_definer only.';

revoke all on function verification.apply_official_account(uuid, text, text, text)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
revoke all on function verification.apply_official_audience(uuid, timestamptz, bigint, integer, bigint, timestamptz)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
grant execute on function verification.apply_official_account(uuid, text, text, text)
  to influx_social_definer;
grant execute on function verification.apply_official_audience(uuid, timestamptz, bigint, integer, bigint, timestamptz)
  to influx_social_definer;

reset role;
revoke create on schema verification from influx_verification_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_verification_definer', current_user);
end
$$;

-- 4.2 The projection and the status trigger, as influx_social_definer -----------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_social_definer', current_user);
end
$$;
grant create on schema social to influx_social_definer;
set role influx_social_definer;

create or replace function social.apply_official_projection(
  p_connection_id        uuid,
  p_account_snapshot_id  bigint
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session  text := session_user;
  v_conn     record;
  v_snap     record;
begin
  if v_session <> 'influx_worker_login' and v_session like 'influx\_%' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if p_connection_id is null or p_account_snapshot_id is null then
    return;
  end if;

  select c.id, c.social_account_id, c.status, c.external_account_id, c.external_handle
    into v_conn
    from social.connections c
   where c.id = p_connection_id;
  if not found then
    return;
  end if;

  select s.collected_at, s.followers_count, s.posts_last_30_days, s.avg_comments_last_12,
         s.retention_expires_at
    into v_snap
    from social.account_snapshots s
   where s.id = p_account_snapshot_id and s.connection_id = p_connection_id;
  if not found then
    return;
  end if;

  perform verification.apply_official_account(v_conn.social_account_id, v_conn.status,
                                              v_conn.external_account_id, v_conn.external_handle);
  perform verification.apply_official_audience(p_connection_id, v_snap.collected_at,
                                               v_snap.followers_count, v_snap.posts_last_30_days,
                                               v_snap.avg_comments_last_12::bigint,
                                               v_snap.retention_expires_at);
end
$$;

comment on function social.apply_official_projection(uuid, bigint) is
  'SAC 06 (0423; sac/modele.md §2): after social.persist_sync_snapshots, in the same transaction, '
  'the account snapshot of the connection projected on the official badges: '
  'verification.apply_official_account (the connection status, external_account_id, '
  'external_handle), then verification.apply_official_audience (followers, posts, avg_comments_last_12, '
  'retention_expires_at). An unknown connection or a snapshot of another connection: nothing. Worker '
  'session only (42501 for any other influx_ connection role). SECURITY DEFINER owned by '
  'influx_social_definer, empty search_path; EXECUTE for influx_worker only.';

revoke all on function social.apply_official_projection(uuid, bigint)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
grant execute on function social.apply_official_projection(uuid, bigint) to influx_worker;

reset role;

-- the trigger function and the trigger, by the owner of the table (CREATE TRIGGER requires EXECUTE on
-- the function: created first, then the trigger, then REVOKE and the owner change, as 0233 section 9)
create or replace function social.on_connection_status_change()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;
  perform verification.apply_official_account(new.social_account_id, new.status,
                                              new.external_account_id, new.external_handle);
  return null;
end
$$;

comment on function social.on_connection_status_change() is
  'SAC 06 (0423; sac/modele.md §1, §2): AFTER INSERT OR UPDATE OF status on social.connections, a '
  'status written (unchanged on UPDATE: nothing): verification.apply_official_account with the new '
  'status, external_account_id and external_handle (grant, to_refresh, expiry and erasure of the '
  'official badges). SECURITY DEFINER owned by influx_social_definer, empty search_path; no EXECUTE '
  'for anyone.';

drop trigger if exists connections_official_status on social.connections;
create trigger connections_official_status
  after insert or update of status on social.connections
  for each row execute function social.on_connection_status_change();

revoke all on function social.on_connection_status_change()
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
alter function social.on_connection_status_change() owner to influx_social_definer;

-- 6. The reprise of the live connections (no-op on an empty base) ------------------------------------

set role influx_social_definer;
do $$
declare
  v_row  record;
begin
  for v_row in
    select c.id, c.social_account_id, c.status, c.external_account_id, c.external_handle,
           (select s.id from social.account_snapshots s
             where s.connection_id = c.id
             order by s.collected_at desc, s.id desc
             limit 1) as snapshot_id
      from social.connections c
     where c.status in ('connected', 'partial_scopes')
     order by c.id
  loop
    if v_row.snapshot_id is not null then
      perform social.apply_official_projection(v_row.id, v_row.snapshot_id);
    else
      perform verification.apply_official_account(v_row.social_account_id, v_row.status,
                                                  v_row.external_account_id,
                                                  v_row.external_handle);
    end if;
  end loop;
end
$$;
reset role;

revoke create on schema social from influx_social_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_social_definer', current_user);
end
$$;

-- 4.3 The task badge_lifecycle, as influx_maintenance_definer (0230 window) ----------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_maintenance_definer', current_user);
end
$$;
grant create on schema ops to influx_maintenance_definer;
set role influx_maintenance_definer;

create or replace function ops.run_badge_lifecycle(
  p_run_id   uuid,
  p_attempt  smallint
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_grace     integer;
  v_reminder  integer;
  v_left      integer := 500;
  v_row       record;
begin
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code::text = 'badge_lifecycle') then
    raise exception 'no open badge_lifecycle run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;
  select (s.value)::integer into v_grace
    from backoffice.operational_settings s where s.key = 'badge_grace_days';
  select (s.value)::integer into v_reminder
    from backoffice.operational_settings s where s.key = 'badge_reminder_days';
  if v_grace is null or v_reminder is null then
    raise exception 'verification parameters missing' using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- a. the line of a holding badge no longer exists: the badge ends, by the system (modele point 6);
  -- an official one is erased at once, without e-mail nor lead.updated (SAC modele §4)
  for v_row in
    select b.id, b.account_id, b.level,
           b.evidence_source in ('oauth_official', 'official_api') as official
      from verification.badges b
     where b.state in ('active', 'to_refresh', 'to_reconfirm')
       and b.social_account_id is not null
       and not exists (select 1 from profiles.creator_social_accounts s
                        where s.id = b.social_account_id)
     order by b.id
     limit v_left
       for update of b skip locked
  loop
    update verification.badges b set state = 'expired'
     where b.id = v_row.id and b.state in ('active', 'to_refresh', 'to_reconfirm');
    if found then
      if v_row.official then
        update verification.badges b
           set observed_followers                 = null,
               observed_posts_last_30_days        = null,
               observed_avg_comments              = null,
               observed_engagement_bp             = null,
               observed_period_start              = null,
               observed_period_end                = null,
               declared_followers_at_decision     = null,
               declared_posts_at_decision         = null,
               declared_comments_at_decision      = null,
               declared_engagement_bp_at_decision = null,
               observed_platform_account_ref      = null,
               observed_handle_at_decision        = '[deleted]',
               findings_erased_at                 = pg_catalog.now()
         where b.id = v_row.id and b.state = 'expired' and b.findings_erased_at is null;
      end if;
      perform audit.append('verification.badge_expired', 'verification_badge', v_row.id,
                           pg_catalog.jsonb_build_object('level', v_row.level,
                                                         'cause', 'line_deleted'));
      if not v_row.official then
        perform ops.queue_badge_change(v_row.account_id, v_row.id, null, true);
      end if;
      v_left := v_left - 1;
    end if;
  end loop;

  -- e. an official audience without sync for its retention (SAC modele §1): expired and erased, no
  -- grace, no e-mail, no lead.updated
  for v_row in
    select b.id, b.level
      from verification.badges b
     where b.state in ('active', 'to_refresh', 'to_reconfirm')
       and b.evidence_source = 'official_api'
       and b.findings_erased_at is null
       and b.expires_at is not null
       and b.expires_at <= pg_catalog.now()
     order by b.expires_at, b.id
     limit v_left
       for update of b skip locked
  loop
    update verification.badges b set state = 'expired'
     where b.id = v_row.id and b.state in ('active', 'to_refresh', 'to_reconfirm');
    if found then
      update verification.badges b
         set observed_followers                 = null,
             observed_posts_last_30_days        = null,
             observed_avg_comments              = null,
             observed_engagement_bp             = null,
             observed_period_start              = null,
             observed_period_end                = null,
             declared_followers_at_decision     = null,
             declared_posts_at_decision         = null,
             declared_comments_at_decision      = null,
             declared_engagement_bp_at_decision = null,
             observed_platform_account_ref      = null,
             observed_handle_at_decision        = '[deleted]',
             findings_erased_at                 = pg_catalog.now()
       where b.id = v_row.id and b.state = 'expired' and b.findings_erased_at is null;
      perform audit.append('verification.badge_expired', 'verification_badge', v_row.id,
                           pg_catalog.jsonb_build_object('level', v_row.level,
                                                         'cause', 'official_stale'));
      v_left := v_left - 1;
    end if;
  end loop;

  -- b. the end of the grace (RG70): to_refresh or to_reconfirm at expires_at + badge_grace_days
  for v_row in
    select b.id, b.account_id, b.level, b.social_account_id
      from verification.badges b
     where b.state in ('to_refresh', 'to_reconfirm')
       and b.evidence_source not in ('oauth_official', 'official_api')
       and b.expires_at is not null
       and b.expires_at + pg_catalog.make_interval(days => v_grace) <= pg_catalog.now()
     order by b.expires_at, b.id
     limit v_left
       for update of b skip locked
  loop
    update verification.badges b set state = 'expired'
     where b.id = v_row.id and b.state in ('to_refresh', 'to_reconfirm');
    if found then
      if v_row.level = 'audience_verified' then
        perform profiles.refresh_creator_public_network(v_row.social_account_id);
      end if;
      perform audit.append('verification.badge_expired', 'verification_badge', v_row.id,
                           pg_catalog.jsonb_build_object('level', v_row.level,
                                                         'cause', 'grace_ended'));
      perform ops.queue_badge_change(v_row.account_id, v_row.id, 'verification.expiry_removed', true);
      v_left := v_left - 1;
    end if;
  end loop;

  -- c. the expiry (RG69, RG70 « J+0 »; 06 RG54): active at expires_at -> to_refresh, visible, dated
  for v_row in
    select b.id, b.account_id, b.level, b.social_account_id
      from verification.badges b
     where b.state = 'active'
       and b.evidence_source not in ('oauth_official', 'official_api')
       and b.expires_at is not null
       and b.expires_at <= pg_catalog.now()
     order by b.expires_at, b.id
     limit v_left
       for update of b skip locked
  loop
    update verification.badges b set state = 'to_refresh'
     where b.id = v_row.id and b.state = 'active';
    if found then
      if v_row.level = 'audience_verified' then
        perform profiles.refresh_creator_public_network(v_row.social_account_id);
      end if;
      perform audit.append('verification.badge_to_refresh', 'verification_badge', v_row.id,
                           pg_catalog.jsonb_build_object('level', v_row.level));
      perform ops.queue_badge_change(v_row.account_id, v_row.id, 'verification.expiry_to_refresh',
                                     true);
      v_left := v_left - 1;
    end if;
  end loop;

  -- d. the reminder (RG70 « J-15 », CA45): once, the badge otherwise unchanged
  for v_row in
    select b.id, b.account_id, b.level
      from verification.badges b
     where b.state = 'active'
       and b.evidence_source not in ('oauth_official', 'official_api')
       and b.reminder_sent_at is null
       and b.expires_at is not null
       and b.expires_at > pg_catalog.now()
       and b.expires_at - pg_catalog.make_interval(days => v_reminder) <= pg_catalog.now()
     order by b.expires_at, b.id
     limit v_left
       for update of b skip locked
  loop
    update verification.badges b set reminder_sent_at = pg_catalog.now()
     where b.id = v_row.id and b.state = 'active' and b.reminder_sent_at is null;
    if found then
      perform audit.append('verification.badge_reminded', 'verification_badge', v_row.id,
                           pg_catalog.jsonb_build_object('level', v_row.level));
      perform ops.queue_badge_change(v_row.account_id, v_row.id, 'verification.expiry_reminder',
                                     false);
      v_left := v_left - 1;
    end if;
  end loop;

  return 500 - v_left;
end
$$;

comment on function ops.run_badge_lifecycle(uuid, smallint) is
  'E-4 badge_lifecycle (0230, 0423; 08 RG69 to RG71, CA45 to CA47; 06 RG54, CA31; 03 C(15); '
  'l2f/modele.md points 1, 2, 6; sac/modele.md §1): at most 500 badges per call (500: call again), '
  'in this order: a. a holding badge of a network line that no longer exists -> expired (cause '
  'line_deleted; an official one erased at once, no e-mail nor lead.updated); e. an official '
  'audience at its expires_at (the snapshot retention) -> expired and erased, no grace (cause '
  'official_stale, no e-mail); b. a manual badge to_refresh or to_reconfirm at expires_at + '
  'badge_grace_days -> expired (cause grace_ended, verification.expiry_removed); c. a manual badge '
  'active at expires_at -> to_refresh (verification.expiry_to_refresh); d. a manual badge active, '
  'never reminded, at expires_at - badge_reminder_days -> reminder_sent_at '
  '(verification.expiry_reminder). Each change of state: a register line '
  'verification.badge_expired {level, cause} | badge_to_refresh {level} (badge_reminded {level}) on '
  'the badge, written without actor; for a manual badge lead.updated and the public row of an '
  'audience line derived again. Inside the open badge_lifecycle run of this attempt only (55000 '
  'otherwise). SECURITY DEFINER owned by influx_maintenance_definer, empty search_path; EXECUTE for '
  'influx_worker only.';

reset role;
revoke create on schema ops from influx_maintenance_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_maintenance_definer', current_user);
end
$$;

-- 4.4 The manual triggers of 0233 keep the official badges out (SAC fix-3, SACS-2) ---------------------
-- A manual and an official « Compte vérifié » may hold the same line (badges_holding_unique): queue 6
-- watches the manual one only (an entry on the official badge would fall at its disconnection,
-- withdraw_identifier_reviews), and an official insert never raises a manual audience to_reconfirm.

-- the identifier change, as influx_creator_verification_definer (owner and comment as in 0233)
do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_creator_verification_definer', current_user);
end
$$;
grant create on schema verification to influx_creator_verification_definer;
set role influx_creator_verification_definer;

create or replace function verification.track_identifier_change()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_badge     record;
  v_entry     record;
  v_previous  text;
  v_id        uuid;
  v_count     integer;
begin
  if verification.normalize_handle(old.handle) is not distinct from verification.normalize_handle(new.handle) then
    return null;
  end if;
  -- EC-L2F-08-1: an active « Compte vérifié » on the line (the caller's own: policy of the owner);
  -- SAC fix-3: the manual one only, an official badge never holds an entry of queue 6
  select b.id, b.observed_handle_at_decision into v_badge
    from verification.badges b
   where b.account_id = new.account_id and b.social_account_id = new.id
     and b.level = 'account_verified' and b.state = 'active'
     and b.evidence_source = 'public_profile';
  if not found then
    return null;
  end if;

  -- modele point 12: one open entry per line, updated at each new change
  select r.id, r.previous_handle, r.change_count into v_entry
    from verification.identifier_change_reviews r
   where r.account_id = new.account_id and r.social_account_id = new.id and r.state = 'open'
     for update;
  if found then
    if verification.normalize_handle(new.handle)
         is not distinct from verification.normalize_handle(v_entry.previous_handle) then
      -- EC-L2F-08-4: back to the previous handle, nothing left to control
      update verification.identifier_change_reviews r
         set state                 = 'withdrawn',
             withdrawn_cause       = 'reverted',
             closed_at             = pg_catalog.now(),
             claimed_by_account_id = null,
             claimed_at            = null,
             claim_expires_at      = null
       where r.id = v_entry.id;
      perform audit.append('verification.identifier_change_withdrawn', 'identifier_change_review',
                           v_entry.id,
                           pg_catalog.jsonb_build_object('cause', 'reverted', 'badge_id', v_badge.id));
    else
      update verification.identifier_change_reviews r
         set new_handle      = new.handle,
             change_count    = r.change_count + 1,
             last_changed_at = pg_catalog.now()
       where r.id = v_entry.id
      returning r.change_count into v_count;
      perform audit.append('verification.identifier_changed', 'identifier_change_review', v_entry.id,
                           pg_catalog.jsonb_build_object('network_code', new.network_code,
                                                         'change_count', v_count));
    end if;
    return null;
  end if;

  -- modele point 12: the last confirmed finding on this badge, otherwise the badge's handle
  select r.observed_handle into v_previous
    from verification.identifier_change_reviews r
   where r.badge_id = v_badge.id and r.state = 'confirmed' and r.observed_handle is not null
   order by r.decided_at desc, r.id desc
   limit 1;
  v_previous := coalesce(v_previous, v_badge.observed_handle_at_decision, old.handle);
  if v_previous is null
     or verification.normalize_handle(new.handle)
          is not distinct from verification.normalize_handle(v_previous) then
    return null;
  end if;

  insert into verification.identifier_change_reviews
    (account_id, social_account_id, network_code, badge_id, previous_handle, new_handle)
  values (new.account_id, new.id, new.network_code, v_badge.id, v_previous, new.handle)
  returning id into v_id;
  perform audit.append('verification.identifier_changed', 'identifier_change_review', v_id,
                       pg_catalog.jsonb_build_object('network_code', new.network_code,
                                                     'change_count', 1));
  return null;
end
$$;

comment on function verification.track_identifier_change() is
  'AFTER UPDATE OF handle on profiles.creator_social_accounts (0233, 0423 SAC fix-3; 08 RG78, CA54; '
  'modele point 12; EC-L2F-08-1 to -4): when the normalised handle (verification.normalize_handle(), '
  '0228) changes on a line that holds an active manual « Compte vérifié » (evidence public_profile; '
  'never the official one, oauth_official): the open entry of the line updated (new_handle, '
  'change_count, last_changed_at; verification.identifier_changed {network_code, change_count}), or '
  'withdrawn when the handle comes back to its previous one (reverted); otherwise an entry of queue '
  '6 opened, previous_handle = the last confirmed finding on the badge or the badge''s handle at the '
  'decision (nothing when the new handle is that one). The badge never changes. Never a handle in the '
  'register. Never on the erasure (WHEN current_user <> influx_privacy_definer). SECURITY DEFINER '
  'owned by influx_creator_verification_definer, empty search_path; no EXECUTE for anyone.';

reset role;
revoke create on schema verification from influx_creator_verification_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_creator_verification_definer', current_user);
end
$$;

-- the audience restore: its trigger re-created by the owner of the table with an official insert
-- out of its WHEN (CREATE TRIGGER requires EXECUTE on the function: granted by its owner for the
-- creation only, then revoked; the function of 0233 is unchanged)
do $$
declare
  v_me  constant text := current_user;
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_verification_definer', v_me);
  set role influx_verification_definer;
  execute format('grant execute on function verification.restore_reconfirmed_audience() to %I', v_me);
  reset role;

  drop trigger if exists badges_restore_reconfirmed_audience on verification.badges;
  create trigger badges_restore_reconfirmed_audience
    after insert on verification.badges
    for each row
    when (new.level = 'account_verified' and new.state = 'active'
          and new.evidence_source not in ('oauth_official', 'official_api'))
    execute function verification.restore_reconfirmed_audience();

  set role influx_verification_definer;
  execute format('revoke execute on function verification.restore_reconfirmed_audience() from %I',
                 v_me);
  reset role;
  execute format('revoke %I from %I', 'influx_verification_definer', v_me);
end
$$;

-- End-state assertions -------------------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_fn       record;
  v_bad      text;
begin
  -- the definer windows are closed
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname in ('influx_verification_definer', 'influx_social_definer',
                         'influx_maintenance_definer', 'influx_creator_verification_definer')
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception 'definer role left with usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_verification_definer', 'verification', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_social_definer', 'social', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_maintenance_definer', 'ops', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_creator_verification_definer', 'verification',
                                        'CREATE') then
    raise exception 'definer role left with CREATE privilege';
  end if;

  -- the functions: owner, security, empty search_path, no dynamic SQL, callers
  for v_fn in
    select f.sig, f.owner, f.callers
      from (values
        ('verification.apply_official_account(uuid,text,text,text)',
         'influx_verification_definer', array['influx_social_definer']),
        ('verification.apply_official_audience(uuid,timestamp with time zone,bigint,integer,bigint,timestamp with time zone)',
         'influx_verification_definer', array['influx_social_definer']),
        ('social.apply_official_projection(uuid,bigint)',
         'influx_social_definer', array['influx_worker']),
        ('social.on_connection_status_change()',
         'influx_social_definer', array[]::text[]),
        ('ops.run_badge_lifecycle(uuid,smallint)',
         'influx_maintenance_definer', array['influx_worker']),
        ('verification.track_identifier_change()',
         'influx_creator_verification_definer', array[]::text[]),
        ('verification.restore_reconfirmed_audience()',
         'influx_verification_definer', array[]::text[])
      ) as f (sig, owner, callers)
  loop
    if (select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
         where oid = v_fn.sig::regprocedure) <> v_fn.owner
       or not (select prosecdef from pg_catalog.pg_proc where oid = v_fn.sig::regprocedure)
       or (select proconfig from pg_catalog.pg_proc where oid = v_fn.sig::regprocedure)
            is distinct from array['search_path=""'] then
      raise exception '% violates SECURITY DEFINER invariants', v_fn.sig;
    end if;
    if (select prosrc from pg_catalog.pg_proc where oid = v_fn.sig::regprocedure) ~* c_dynamic then
      raise exception '% must not use dynamic SQL', v_fn.sig;
    end if;
    select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
      into v_bad
      from pg_catalog.pg_proc p
     cross join lateral pg_catalog.aclexplode(
       case
         when p.proacl is null then pg_catalog.acldefault('f', p.proowner)
         when pg_catalog.array_ndims(p.proacl) = 1
              and pg_catalog.array_length(p.proacl, 1) > 0
           then p.proacl
         else null::aclitem[]
       end
     ) a
     where p.oid = v_fn.sig::regprocedure
       and a.privilege_type = 'EXECUTE'
       and a.grantee <> p.proowner
       and (a.grantee = 0 or not (a.grantee::regrole::text = any (v_fn.callers)));
    if v_bad is not null then
      raise exception '% has unexpected EXECUTE grantee(s): %', v_fn.sig, v_bad;
    end if;
  end loop;

  -- the advertiser gains nothing
  if pg_catalog.has_function_privilege('influx_advertiser',
       'social.apply_official_projection(uuid,bigint)', 'EXECUTE')
     or pg_catalog.has_function_privilege('influx_advertiser',
       'verification.apply_official_account(uuid,text,text,text)', 'EXECUTE') then
    raise exception 'influx_advertiser must not reach the official doors';
  end if;

  if not exists (select 1 from pg_catalog.pg_trigger t
                  where t.tgrelid = 'social.connections'::regclass
                    and t.tgname = 'connections_official_status' and not t.tgisinternal) then
    raise exception 'trigger connections_official_status missing';
  end if;

  -- SAC fix-3: the audience restore skips an official insert
  if not exists (select 1 from pg_catalog.pg_trigger t
                  where t.tgrelid = 'verification.badges'::regclass
                    and t.tgname = 'badges_restore_reconfirmed_audience' and not t.tgisinternal
                    and pg_catalog.pg_get_triggerdef(t.oid) like '%oauth_official%') then
    raise exception 'trigger badges_restore_reconfirmed_audience must skip the official badges';
  end if;
end
$$;
