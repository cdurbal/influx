-- =============================================================================
-- 0459_social_erase_official_badge_figures
-- -----------------------------------------------------------------------------
-- SAD fix-1 (jalons/sad/annexe.md § Revue: SADS-1 and SADR-1 for the milestone, SADS-2, SADS-3;
-- sad/modele.md §5, §6; social-apis 04 RG-CONF13, RG-CONF22; D72; art. 17 GDPR). Signalled I-4
-- (security-reviewed: marker at the attestation of the review).
--
-- 1. RIGHTS: influx_privacy_definer gains UPDATE (and nothing else) on the findings of a badge
--    (observed_followers, observed_posts_last_30_days, observed_avg_comments, observed_engagement_bp,
--    observed_period_start, observed_period_end, declared_followers_at_decision,
--    declared_posts_at_decision, declared_comments_at_decision, declared_engagement_bp_at_decision,
--    findings_erased_at), under its policy badges_privacy_definer_erase of 0226 unchanged (an account
--    already deleted, no holding badge written).
-- 2. privacy.execute_request(uuid, jsonb) recreated from 0458 §3.2, unchanged but step 3 quinquies:
--    after the revocation of the holding badges, every official badge of the account (oauth_official,
--    official_api), whatever its state, loses its observed and declared figures and period and
--    takes findings_erased_at, as verification.apply_official_account (0423) does at a
--    disconnection (SADS-1, SADR-1: the revocation left the exact followers, posts and comments of
--    the API 1 095 days, the trigger of 0423 reaching the holding badges only). A manual badge is
--    unchanged: its findings go with ops.purge_verification_findings (EC-SAC-06-6, 08 RG100).
-- 3. profiles.derive_public_network_after_official_badge() recreated (same owner, still no
--    executor): nothing for a badge whose account is deleted (SADS-2: the erasure deletes the rows of
--    creator_public_networks at step 3 quater, the revocation of step 3 quinquies fired this trigger
--    and recreated them). The guard reads identity.accounts (id, status), a right of
--    influx_identity_definer since 0004; it never depends on current_user.
-- 4. profiles.refresh_creator_public_line_audience(uuid) recreated from 0457 (same owner, still no
--    executor): pg_catalog.pg_advisory_xact_lock(hashtextextended('profiles.public_line_audience:' ||
--    line, 0)) before any read (SADS-3: a sync beside a withdrawal could read the consent still shared
--    and write the dimension back after the withdrawal, until the next refresh).
-- 5. Reprise: the official badges of the accounts already deleted lose their findings (same columns,
--    findings_erased_at kept when written); the rows of creator_public_networks recreated for them by
--    the trigger of 0457 are deleted (EC-SAD-fix-1-2).
-- 6. End-state assertions.
--
-- I-4 rights summary:
--   - influx_privacy_definer: UPDATE of the eleven columns of point 1 on verification.badges, its only
--     new right (no SELECT gained: the step writes them without reading them, EC-SAD-fix-1-1);
--   - influx_advertiser, influx_creator, influx_agent, influx_admin: nothing new;
--   - influx_identity_definer: nothing new (owns the two recreated functions as before).
--   Asserted: no role reached from influx_advertiser executes a function of influx_social_definer nor
--   of influx_verification_definer (modele §7, T9.6-O).
--
-- Micro-gaps (EC):
--   EC-SAD-fix-1-1  findings_erased_at is written now() on every official badge of the erased account,
--                   one already erased at a disconnection included (the step cannot read it without a
--                   SELECT right the line forbids); only the date of an erasure already done moves.
--   EC-SAD-fix-1-2  the reprise also deletes the rows of creator_public_networks of a deleted account
--                   (no figure, no listed_at, but a network code and a primary flag left after the
--                   erasure); the erasure itself deletes them and no trigger recreates them now.
--
-- ROLLBACK: recreate privacy.execute_request as in 0458 §3.2 (as influx_privacy_definer),
-- profiles.derive_public_network_after_official_badge and profiles.refresh_creator_public_line_audience
-- as in 0457 §6.3 and §5 (as influx_identity_definer); revoke the UPDATE of point 1 from
-- influx_privacy_definer. The erased findings are not restored (by nature).
-- =============================================================================

-- 1. What influx_privacy_definer writes of a badge of an erased account (SADS-1) ----------------------

grant update (observed_followers, observed_posts_last_30_days, observed_avg_comments,
              observed_engagement_bp, observed_period_start, observed_period_end,
              declared_followers_at_decision, declared_posts_at_decision,
              declared_comments_at_decision, declared_engagement_bp_at_decision, findings_erased_at)
   on verification.badges to influx_privacy_definer;

-- 2. The erasure, by its owner (0458 §3.2) -------------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_privacy_definer', current_user);
end
$$;
grant create on schema privacy to influx_privacy_definer;
set role influx_privacy_definer;

-- 2.1 The erasure (0137 ... 0411, 0458): unchanged but step 3 quinquies (0459)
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
  -- 0459 (SAD fix-1; SADS-1, SADR-1): every official badge of the account (oauth_official,
  -- official_api), whatever its state, loses its findings now, as verification.apply_official_account
  -- (0423) erases them at a disconnection: the revocation above leaves no holding badge for it to
  -- reach. A manual badge keeps them until ops.purge_verification_findings (08 RG100). Written
  -- without reading them (influx_privacy_definer holds UPDATE only on these columns, EC-SAD-fix-1-1).
  update verification.badges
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
         findings_erased_at                 = pg_catalog.now()
   where account_id = v_account.id
     and evidence_source in ('oauth_official', 'official_api');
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
  'dimensions, source erasure} per line before account.anonymized. Since 0459 (SAD fix-1): step 3 '
  'quinquies also erases the findings of every official badge (oauth_official, official_api), '
  'whatever its state: observed and declared figures and period emptied, findings_erased_at written; '
  'a manual badge unchanged.';

reset role;
revoke create on schema privacy from influx_privacy_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_privacy_definer', current_user);
end
$$;

-- 3. The two derivations, by their owner (0457 §5, §6.3) ------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_identity_definer', current_user);
end
$$;
grant create on schema profiles to influx_identity_definer;
set role influx_identity_definer;

-- 3.1 an official badge of an erased account derives nothing (SADS-2)
create or replace function profiles.derive_public_network_after_official_badge()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if new.social_account_id is null then
    return null;
  end if;
  -- 0459 (SAD fix-1; SADS-2): the account of the badge, never the caller, decides; an erased one keeps
  -- no row of creator_public_networks (deleted by the erasure, step 3 quater)
  if exists (select 1 from identity.accounts a
              where a.id = new.account_id and a.status = 'deleted') then
    return null;
  end if;
  perform profiles.refresh_creator_public_network(new.social_account_id);
  return null;
end
$$;

comment on function profiles.derive_public_network_after_official_badge() is
  'SAD (0457; modele §5): AFTER INSERT OR UPDATE of the state, figures, period, grant or erasure of an '
  'official audience badge (evidence official_api, level audience_verified) on verification.badges: '
  'profiles.refresh_creator_public_network of its line (official_api, official_api_stale, then '
  'RG-CONF02). Since 0459 (SAD fix-1): nothing for a badge whose account is deleted (the erasure '
  'deleted its rows). SECURITY DEFINER owned by influx_identity_definer, empty search_path; no '
  'EXECUTE for anyone.';

-- 3.2 one derivation of a line at a time (SADS-3)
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
  -- 0459 (SAD fix-1; SADS-3): one derivation of a line at a time, the lock taken before any read: a
  -- sync running beside a withdrawal waits for its commit, then reads the consent withdrawn (each
  -- statement below takes its own snapshot)
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('profiles.public_line_audience:' || p_social_account_id::text, 0));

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
  'anyone (called by the derivations, the consent, snapshot and disconnection triggers, the reprises). Since '
  '0459 (SAD fix-1): pg_advisory_xact_lock(profiles.public_line_audience:<line>) before any read.';

revoke all on function profiles.refresh_creator_public_line_audience(uuid)
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;
revoke all on function profiles.derive_public_network_after_official_badge()
  from public, anon, authenticated, service_role, influx_advertiser, influx_creator, influx_agent,
       influx_admin;

reset role;
revoke create on schema profiles from influx_identity_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 4. Reprise: the accounts already erased (SADS-1, SADS-2) ----------------------------------------------
-- As the migration role (owner of the tables). The guarded trigger above derives nothing for them.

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
       findings_erased_at                 = coalesce(b.findings_erased_at, pg_catalog.now())
 where b.evidence_source in ('oauth_official', 'official_api')
   and b.ended_at is not null
   and exists (select 1 from identity.accounts a where a.id = b.account_id and a.status = 'deleted')
   and (b.findings_erased_at is null
        or b.observed_followers is not null or b.observed_posts_last_30_days is not null
        or b.observed_avg_comments is not null or b.observed_engagement_bp is not null
        or b.observed_period_start is not null or b.observed_period_end is not null
        or b.declared_followers_at_decision is not null or b.declared_posts_at_decision is not null
        or b.declared_comments_at_decision is not null
        or b.declared_engagement_bp_at_decision is not null);

delete from profiles.creator_public_networks n
 where exists (select 1 from identity.accounts a where a.id = n.account_id and a.status = 'deleted');

-- 5. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  v_fn    record;
  v_body  text;
begin
  -- owners, modes, empty search_path, exact EXECUTE grantees (unchanged)
  for v_fn in
    select * from (values
      ('privacy.execute_request(uuid, jsonb)', 'influx_privacy_definer', 'influx_privacy'),
      ('profiles.derive_public_network_after_official_badge()', 'influx_identity_definer', ''),
      ('profiles.refresh_creator_public_line_audience(uuid)', 'influx_identity_definer', '')
    ) as f(sig, owner, grantees)
  loop
    if not exists (select 1 from pg_catalog.pg_proc p
                    where p.oid = v_fn.sig::regprocedure
                      and p.prosecdef
                      and p.proowner::regrole::text = v_fn.owner
                      and p.proconfig = array['search_path=""']) then
      raise exception '0459: % is not SECURITY DEFINER owned by % with an empty search_path', v_fn.sig,
        v_fn.owner;
    end if;
    if coalesce((select pg_catalog.string_agg(a.grantee::regrole::text, ','
                                              order by a.grantee::regrole::text)
                   from pg_catalog.pg_proc p,
                        aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where p.oid = v_fn.sig::regprocedure and a.privilege_type = 'EXECUTE'
                    and a.grantee <> p.proowner), '') <> v_fn.grantees then
      raise exception '0459: % is executable by another role than "%"', v_fn.sig, v_fn.grantees;
    end if;
  end loop;

  -- the erasure: the 0458 step still there, the official findings erased
  v_body := pg_catalog.pg_get_functiondef('privacy.execute_request(uuid, jsonb)'::regprocedure);
  if position('''revocation_cleanup:''' in v_body) = 0
     or position('declared_engagement_bp_at_decision = null' in v_body) = 0
     or position('evidence_source in (''oauth_official'', ''official_api'')' in v_body) = 0 then
    raise exception '0459: the erasure does not erase the findings of the official badges';
  end if;

  -- the trigger guard reads the account; the lock comes before any read of the line
  if position('''deleted''' in pg_catalog.pg_get_functiondef(
                'profiles.derive_public_network_after_official_badge()'::regprocedure)) = 0 then
    raise exception '0459: the official badge derivation has no guard on an erased account';
  end if;
  v_body := (select p.prosrc from pg_catalog.pg_proc p
              where p.oid = 'profiles.refresh_creator_public_line_audience(uuid)'::regprocedure);
  if position('pg_advisory_xact_lock' in v_body) = 0
     or position('pg_advisory_xact_lock' in v_body) > position('select' in v_body) then
    raise exception '0459: the line audience is read before its lock';
  end if;

  -- influx_privacy_definer: UPDATE of the findings, no SELECT gained on them
  if not pg_catalog.has_column_privilege('influx_privacy_definer', 'verification.badges',
                                         'findings_erased_at', 'UPDATE')
     or not pg_catalog.has_column_privilege('influx_privacy_definer', 'verification.badges',
                                            'declared_followers_at_decision', 'UPDATE')
     or pg_catalog.has_column_privilege('influx_privacy_definer', 'verification.badges',
                                        'findings_erased_at', 'SELECT')
     or pg_catalog.has_column_privilege('influx_privacy_definer', 'verification.badges',
                                        'declared_followers_at_decision', 'SELECT')
     or pg_catalog.has_table_privilege('influx_privacy_definer', 'verification.badges',
                                       'INSERT, DELETE, TRUNCATE') then
    raise exception '0459: influx_privacy_definer holds another right on the badges';
  end if;

  -- the reprise: no official finding left on an erased account, no projected line of it
  if exists (select 1 from verification.badges b
               join identity.accounts a on a.id = b.account_id and a.status = 'deleted'
              where b.evidence_source in ('oauth_official', 'official_api')
                and (b.findings_erased_at is null or b.observed_followers is not null
                     or b.observed_posts_last_30_days is not null
                     or b.observed_avg_comments is not null)) then
    raise exception '0459: an erased account keeps the findings of an official badge';
  end if;
  if exists (select 1 from profiles.creator_public_networks n
               join identity.accounts a on a.id = n.account_id and a.status = 'deleted') then
    raise exception '0459: an erased account keeps a projected network line';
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
    raise exception '0459: the advertiser reaches influx_social_definer or influx_verification_definer';
  end if;

  -- no owner left with CREATE
  if pg_catalog.has_schema_privilege('influx_privacy_definer', 'privacy', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_identity_definer', 'profiles', 'CREATE') then
    raise exception '0459: an owner kept CREATE';
  end if;
end
$$;
