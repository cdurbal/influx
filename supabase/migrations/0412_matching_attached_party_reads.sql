-- =============================================================================
-- 0412_matching_attached_party_reads
-- -----------------------------------------------------------------------------
-- L4A-fix-2 (L4AS-1, jalons/l4a/annexe.md § Revue; modele §4 P4: "each submitter learns its own act
-- only"; founder decision of 2026-12-21: a1, b yes, c accepted): a party attached in the queue (it
-- submitted into an introduction of the same triplet while it waited for INFLUXX, its submission
-- counting as its acceptance) reads that introduction as its initiator would, never as a target.
--
-- 1. a1: two neutral reasons of list A, one per origin, not_retained (brand_contact_request) and
--    application_not_retained (creator_application): never correctable, never commented, offered to
--    the agent for an initiator like any reason of its origin, and read by the attached party in place
--    of the real reason (the real one is the initiator's own, which the attached party never wrote).
-- 2. matching.introductions_of(uuid, party_side, uuid) recreated at equal signature (copy of 0411
--    §2.1): is_attached, a submission of the other kind written before any decision (pending, or
--    created_at <= decided_at; an attachment to an approved introduction, invited, comes after it);
--    the attached party reads the origin of its own submission, rejected where its initiator reads
--    rejected, with the neutral reason of its list. c: a withdrawal by the initiator still reads
--    closed to it (risk accepted by the founder, no change).
-- 3. b: matching.reject_introduction(uuid, text, text) recreated at equal signature (copy of 0410 §5):
--    the rejection_motivated e-mail also goes to the attached party (its own idempotency key, by
--    recipient, 0406); the e-mail carries identifiers and codes only, the reason read at sending from
--    the recipient's projection (L4D).
-- 4. privacy.export_document(uuid, text[], jsonb) recreated at equal signature (copy of 0411 §3.1),
--    activity_log only: the attached party's own introduction.party_accepted of its attachment is
--    served as introduction.created, the line its initiator holds; the register is unchanged.
--
-- No new column, no new grant: influx_intro_owner already reads interest_submissions (id,
-- introduction_id, submitted_by_account_id, kind, campaign_id, attempt_no, 0407) and created_at
-- through introductions_of (0411); influx_privacy_definer reads the projection only.
--
-- ROLLBACK: recreate matching.introductions_of and the comment of read_own_introductions as in 0411
-- §2.1, §2.2 and matching.reject_introduction as in 0410 §5 (as influx_intro_owner),
-- privacy.export_document as in 0411 §3.1 (as influx_privacy_definer); restore the comments of
-- matching.rejection_reasons (0401) and matching.introduction_email_kind (0406); delete the two
-- neutral reasons once no introduction carries them (rejection_reason_code is a foreign key).
-- =============================================================================

-- 1. Two neutral reasons of list A, one per origin (a1) -------------------------------------------------

insert into matching.rejection_reasons
  (code, label_key, message_key, applies_to, is_correctable, requires_comment, position, is_active)
values
  ('not_retained', 'reason.introduction.not_retained', 'introductionDecision.reason.not_retained',
   'brand_contact_request', false, false, 11, true),
  ('application_not_retained', 'reason.introduction.application_not_retained',
   'introductionDecision.reason.application_not_retained', 'creator_application', false, false, 31,
   true)
on conflict (code) do nothing;

comment on table matching.rejection_reasons is
  '0401 (04 §5.6 list A; 13 RG83 contact request; 11 RG92 application; EC-L4A-01-1): the typed '
  'reason of a refusal by INFLUXX, of the origin of the introduction (applies_to), its correctability '
  '(13 RG67 second chance) and its comment requirement (13 RG86: a comment adds to a typed reason, '
  'never replaces it); declined_by_party marks the refusal B. budget_mismatch and '
  'application_rate_mismatch inactive (D78, EC-L4A-01-2). 0412 (L4AS-1, founder decision a1): '
  'not_retained and application_not_retained, neutral, never correctable nor commented, offered to '
  'the agent for an initiator and read by a party attached in the queue in place of the real reason '
  '(matching.introductions_of). R8: keys, no label in base.';

comment on type matching.introduction_email_kind is
  '0406 (04 §5.6, 13 RG111): what an e-mail of an introduction says. invitation (the party asked to '
  'accept), reminder (J+3, J+6: 13 RG92, written by L4D), reveal_confirmation (13 RG78), '
  'decline_neutral (13 RG88: never who declined nor why), expiry_neutral (a closure without '
  'follow-up, never its sub-reason), rejection_motivated (the typed reason of list A, to the '
  'initiator; since 0412, also to the party attached in the queue, which reads the neutral reason of '
  'its own list), agent_instruction (13 RG81, to the owner agent).';

-- 2. The projection and the refusal A, by their owner (0411 §2.1, 0410 §5) -------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

-- 2.1 The projection for an explicit account and side: an attached party reads as an initiator
create or replace function matching.introductions_of(
  p_account_id       uuid,
  p_side             matching.party_side,
  p_introduction_id  uuid default null
)
returns table (
  introduction_id     uuid,
  reference           text,
  origin              matching.introduction_origin,
  campaign_id         uuid,
  side                matching.party_side,
  state               text,
  reason_code         text,
  submitted_at        timestamptz,
  accepted_at         timestamptz,
  acceptance_current  boolean,
  declined_at         timestamptz,
  opened_at           timestamptz,
  own_submission      jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_account   uuid := p_account_id;
  v_side      matching.party_side := p_side;
  v_language  char(2);
  v_terms     uuid;
begin
  if v_account is null or v_side is null then
    return;
  end if;

  -- whether its own acceptance is still under the version in force of its language (RG68)
  select a.preferred_language into v_language
    from identity.accounts a
   where a.id = v_account;
  select t.id into v_terms
    from identity.terms_in_force('terms_of_service', coalesce(v_language::text, 'en')) t;

  return query
    with own as (
      select i.id, i.reference, i.origin, i.campaign_id, i.status, i.identity_revealed_at,
             i.rejection_reason_code, i.expiry_reason, i.decided_at, i.declined_at,
             i.declined_by_account_id,
             case when v_side = 'advertiser' then i.advertiser_accepted_at
                  else i.creator_accepted_at end as own_accepted_at,
             case when v_side = 'advertiser' then i.advertiser_terms_version_id
                  else i.creator_terms_version_id end as own_terms,
             coalesce((i.origin = 'brand_contact_request' and v_side = 'advertiser')
                      or (i.origin = 'creator_application' and v_side = 'creator'),
                      false) as is_initiator
        from matching.introductions i
       where ((v_side = 'advertiser' and i.advertiser_account_id = v_account)
              or (v_side = 'creator' and i.creator_account_id = v_account))
         and (p_introduction_id is null or i.id = p_introduction_id)
    ),
    mine as (
      select o.*, s.id as submission_id, s.kind as submission_kind, s.pitch, s.concept,
             s.accepts_gift, s.available_on_period, s.created_at as submission_at
        from own o
        left join matching.interest_submissions s
          on s.introduction_id = o.id and s.submitted_by_account_id = v_account
    ),
    judged as (
      select m.*,
             -- it acted: it started it, accepted it, or submitted into it (an attached party)
             (m.is_initiator or m.own_accepted_at is not null or m.submission_id is not null)
               as has_acted,
             -- approved once: invited or open, declined by a party, or closed after a decision
             coalesce(m.status = 'approved'
                      or m.rejection_reason_code = 'declined_by_party'
                      or (m.status in ('withdrawn', 'expired')
                          and (m.decided_at is not null or m.origin = 'influx_proposal')),
                      false) as was_approved,
             -- 0412 (L4AS-1, modele §4 P4): attached in the queue, it submitted the other kind before
             -- any decision, its submission counting as its acceptance; an attachment to an approved
             -- introduction (invited) comes after the decision and stays a target's
             coalesce(m.origin <> 'influx_proposal'
                      and m.submission_kind::text <> m.origin::text
                      and (m.decided_at is null or m.submission_at <= m.decided_at),
                      false) as is_attached
        from mine m
    ),
    shown as (
      select j.*,
             case
               when j.status = 'approved' and j.identity_revealed_at is not null then 'open'
               when j.status = 'approved' then 'approved'
               -- RG101: the queue's mechanics are never shown
               when j.status in ('pending_review', 'in_review') then 'pending'
               when j.rejection_reason_code = 'declined_by_party' then 'not_opened'
               -- 0412: the attached party reads the refusal A as its initiator does
               when j.status = 'rejected' and (j.is_initiator or j.is_attached) then 'rejected'
               when j.status = 'withdrawn' and j.origin = 'influx_proposal'
                 then 'withdrawn_by_influx'
               -- 0412, c: the initiator's withdrawal stays a neutral closed to the attached party
               when j.status = 'withdrawn' and j.is_initiator then 'withdrawn'
               else 'closed'
             end as shown_state
        from judged j
       -- C(18): the target sees nothing before approval, no refusal A, no withdrawal of a member,
       -- unless it acted (then a neutral closed, or, attached in the queue, as an initiator)
       where j.is_initiator
          or j.has_acted
          or j.status = 'approved'
          or j.rejection_reason_code = 'declined_by_party'
          or j.origin = 'influx_proposal'
          or (j.status = 'expired' and j.was_approved)
    )
    select s.id,
           case when s.identity_revealed_at is not null then s.reference end,
           -- 0412: the attached party reads the origin of its own submission, never the other's
           case when s.is_attached then s.submission_kind::text::matching.introduction_origin
                when s.is_initiator or s.was_approved then s.origin end,
           s.campaign_id,
           v_side,
           s.shown_state,
           case
             -- 0412, a1: the neutral reason of its own list, never the initiator's real reason
             when s.shown_state = 'rejected' and s.is_attached then
               case s.submission_kind when 'brand_contact_request' then 'not_retained'
                                      else 'application_not_retained' end
             when s.shown_state = 'rejected' then s.rejection_reason_code
             when s.shown_state = 'closed' and s.status = 'expired'
                  and s.expiry_reason in ('campaign_closed', 'application_deadline_passed')
               then s.expiry_reason::text
           end,
           s.submission_at,
           s.own_accepted_at,
           coalesce(s.own_accepted_at is not null and s.own_terms = v_terms, false),
           case when s.declined_by_account_id = v_account then s.declined_at end,
           s.identity_revealed_at,
           case when s.submission_id is not null then
             pg_catalog.jsonb_build_object(
               'kind', s.submission_kind,
               'pitch', s.pitch,
               'concept', s.concept,
               'accepts_gift', s.accepts_gift,
               'available_on_period', s.available_on_period,
               'formats', coalesce(
                 (select pg_catalog.jsonb_agg(
                           pg_catalog.jsonb_build_object('network_code', f.network_code,
                                                         'format_code', f.format_code)
                           order by f.network_code, f.format_code)
                    from matching.interest_submission_formats f
                   where f.submission_id = s.submission_id),
                 '[]'::jsonb))
           end
      from shown s
     order by s.reference desc;
end
$$;

comment on function matching.introductions_of(uuid, matching.party_side, uuid) is
  '0411, 0412 (modele §3, §4, §11; 03 C(18); 13 RG100, RG101): the projection of the introductions of '
  'an explicit account on an explicit side, the rows of read_own_introductions (0408) without its '
  'session check: one row for p_introduction_id (none when unknown, foreign or invisible), all of '
  'them for NULL, ordered by reference. 0412 (L4AS-1): a party attached in the queue (a submission of '
  'the other kind written before any decision) reads the origin of its own submission and a refusal A '
  'as rejected with the neutral reason of its list (not_retained, application_not_retained), as its '
  'initiator would; the initiator''s withdrawal stays closed to it. Never the other party''s account, '
  'acceptance, submission, refusal B, lock or comment, never created_at nor sla_due_at. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_privacy_definer ONLY '
  '(the export, privacy.export_document); read_own_introductions, of the same owner, serves it to the '
  'session.';

comment on function matching.read_own_introductions(uuid) is
  '0408, 0411, 0412 (modele §3, §4; 03 C(18); 13 RG100, RG101; avis S 4): the introductions of the '
  'session''s member, on its side, as matching.introductions_of projects them; one row for '
  'p_introduction_id (42501 introduction_forbidden when unknown, foreign or invisible), all of them '
  'for NULL, ordered by reference. Its id, the reference once revealed, the origin to its initiator, '
  'to a party attached in the queue (the origin of its own submission) or once approved, the '
  'campaign, its side, the state (pending, approved, open, rejected, not_opened, withdrawn, '
  'withdrawn_by_influx, closed), the reason of a refusal A to its initiator (to an attached party, '
  'the neutral reason of its list) and campaign_closed or application_deadline_passed of an expiry, '
  'the dates of its own acts, whether its acceptance is under the CGU version in force, the instant '
  'of the reveal, its own submission and formats. Never the other party''s account, acceptance, '
  'refusal B, lock or comment, never created_at nor sla_due_at. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_advertiser and influx_creator.';

-- 2.2 Reject (13 RG45, RG83, RG86; 11 RG92; C(18); TM3.6): the e-mail to the attached party too (b)
create or replace function matching.reject_introduction(
  p_introduction_id  uuid,
  p_reason_code      text,
  p_comment          text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_agent      uuid;
  v_gate       record;
  v_required   boolean;
  v_comment    text := nullif(pg_catalog.btrim(coalesce(p_comment, '')), '');
  v_initiator  uuid;
  v_attached   uuid;
begin
  v_agent := matching.require_introduction_agent(false);
  select * into v_gate from matching.lock_held_introduction(p_introduction_id, v_agent);

  -- list A of the origin of the introduction, active; the refusal B marker is a party's alone
  select r.requires_comment into v_required
    from matching.rejection_reasons r
   where r.code = p_reason_code
     and r.code <> 'declined_by_party'
     and r.is_active
     and r.applies_to = v_gate.origin;
  if not found then
    raise exception 'rejection_reason_invalid'
      using errcode = 'invalid_parameter_value', detail = 'rejection_reason_invalid';
  end if;
  -- 13 RG45, RG86: the comment adds to the typed reason, required by other
  if v_required and v_comment is null then
    raise exception 'rejection_comment_required'
      using errcode = 'invalid_parameter_value', detail = 'rejection_comment_required';
  end if;
  if pg_catalog.length(v_comment) > 1000 then
    raise exception 'rejection_comment_too_long'
      using errcode = 'invalid_parameter_value', detail = 'rejection_comment_too_long';
  end if;

  update matching.introductions i
     set status = 'rejected', rejection_reason_code = p_reason_code,
         decided_at = pg_catalog.now(), rejection_comment = v_comment
   where i.id = p_introduction_id;

  -- 13 RG45: the initiator is told, with the typed reason; nothing towards a target (C(18))
  v_initiator := case v_gate.origin
                   when 'brand_contact_request' then v_gate.advertiser_account_id
                   when 'creator_application' then v_gate.creator_account_id
                 end;
  perform matching.queue_introduction_email(p_introduction_id, 'rejection_motivated', v_initiator,
                                            pg_catalog.gen_random_uuid());
  -- 0412, b: the party attached in the queue (its submission of the other kind; one at most, unique
  -- by introduction and kind) is told too, as an initiator; it reads the neutral reason of its list
  select s.submitted_by_account_id into v_attached
    from matching.interest_submissions s
   where s.introduction_id = p_introduction_id
     and s.kind::text <> v_gate.origin::text;
  if v_attached is not null then
    perform matching.queue_introduction_email(p_introduction_id, 'rejection_motivated', v_attached,
                                              pg_catalog.gen_random_uuid());
  end if;

  -- last: identifiers and codes, never the comment
  perform audit.append('introduction.rejected', 'introduction', p_introduction_id,
                       pg_catalog.jsonb_build_object('reason_code', p_reason_code,
                                                     'has_comment', v_comment is not null));
end
$$;

comment on function matching.reject_introduction(uuid, text, text) is
  '0410, 0412 (13 RG45, RG83, RG86; 11 RG92; C(18); TM3.6): the holder of the live claim of queue 8 '
  '(42501, 55000 entry_closed, 55P03 no_live_claim) rejects with a reason of list A, active, of the '
  'origin of the introduction, never declined_by_party (22023 rejection_reason_invalid); the neutral '
  'not_retained and application_not_retained among them (0412, a1); the comment trimmed, required by '
  'requires_comment (22023 rejection_comment_required), 1 000 characters at most (22023 '
  'rejection_comment_too_long). rejected, the reason, decided_at, rejection_comment; the '
  'rejection_motivated e-mail to the initiator and, since 0412 (L4AS-1, b), to the party attached in '
  'the queue, never to a target; LAST introduction.rejected {reason_code, has_comment}. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin.';

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 3. The export, by its owner (0411 §3.1): the attachment served as a creation ------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_privacy_definer', current_user);
end
$$;
grant create on schema privacy to influx_privacy_definer;
set role influx_privacy_definer;

-- 3.1 The export (0137 ... 0352, 0411): unchanged but activity_log, where the attached party's own
-- acceptance of its attachment is served as the creation its initiator holds (0412, L4AS-1)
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
  'the attachment as introduction.created in activity_log.';

reset role;
revoke create on schema privacy from influx_privacy_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_privacy_definer', current_user);
end
$$;

-- 4. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  v_fn  record;
begin
  -- owners, modes, empty search_path, exact EXECUTE grantees
  for v_fn in
    select * from (values
      ('privacy.export_document(uuid, text[], jsonb)', 'influx_privacy_definer', false, ''),
      ('matching.introductions_of(uuid, matching.party_side, uuid)', 'influx_intro_owner', true,
       'influx_privacy_definer'),
      ('matching.read_own_introductions(uuid)', 'influx_intro_owner', true,
       'influx_advertiser,influx_creator'),
      ('matching.reject_introduction(uuid, text, text)', 'influx_intro_owner', true,
       'influx_admin,influx_agent')
    ) as f(sig, owner, definer, grantees)
  loop
    if (select p.proowner::regrole::text from pg_catalog.pg_proc p
         where p.oid = v_fn.sig::regprocedure) <> v_fn.owner then
      raise exception '0412: % is not owned by %', v_fn.sig, v_fn.owner;
    end if;
    if (select p.prosecdef from pg_catalog.pg_proc p where p.oid = v_fn.sig::regprocedure)
       <> v_fn.definer then
      raise exception '0412: % has the wrong security mode', v_fn.sig;
    end if;
    if not exists (select 1 from pg_catalog.pg_proc p
                    where p.oid = v_fn.sig::regprocedure
                      and 'search_path=""' = any (p.proconfig)) then
      raise exception '0412: % has no empty search_path', v_fn.sig;
    end if;
    if coalesce((select pg_catalog.string_agg(a.grantee::regrole::text, ',' order by a.grantee::regrole::text)
                   from pg_catalog.pg_proc p,
                        aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where p.oid = v_fn.sig::regprocedure and a.privilege_type = 'EXECUTE'
                    and a.grantee <> p.proowner), '') <> v_fn.grantees then
      raise exception '0412: % is executable by another role than %', v_fn.sig, v_fn.grantees;
    end if;
  end loop;

  -- the attachment is in the three recreated bodies
  if position('is_attached' in pg_catalog.pg_get_functiondef(
                'matching.introductions_of(uuid, matching.party_side, uuid)'::regprocedure)) = 0 then
    raise exception '0412: the projection does not know the attached party';
  end if;
  if position('v_attached' in pg_catalog.pg_get_functiondef(
                'matching.reject_introduction(uuid, text, text)'::regprocedure)) = 0 then
    raise exception '0412: the refusal A does not tell the attached party';
  end if;
  if position('own_kind' in pg_catalog.pg_get_functiondef(
                'privacy.export_document(uuid, text[], jsonb)'::regprocedure)) = 0
     or position('''application_drafts''' in pg_catalog.pg_get_functiondef(
                'privacy.export_document(uuid, text[], jsonb)'::regprocedure)) = 0 then
    raise exception '0412: the export does not serve the attachment as a creation';
  end if;

  -- a1: the two neutral reasons, active, never correctable nor commented, one per origin
  if (select count(*) from matching.rejection_reasons r
       where (r.code, r.applies_to) in (('not_retained', 'brand_contact_request'),
                                         ('application_not_retained', 'creator_application'))
         and r.is_active and not r.is_correctable and not r.requires_comment) <> 2 then
    raise exception '0412: the neutral reasons of list A are missing or misshaped';
  end if;

  -- no owner left with CREATE, no role with BYPASSRLS or SUPERUSER
  if has_schema_privilege('influx_privacy_definer', 'privacy', 'CREATE')
     or has_schema_privilege('influx_intro_owner', 'matching', 'CREATE') then
    raise exception '0412: an owner role kept CREATE on its schema';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname in ('influx_privacy_definer', 'influx_intro_owner')
                and (r.rolbypassrls or r.rolsuper)) then
    raise exception '0412: a role holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
