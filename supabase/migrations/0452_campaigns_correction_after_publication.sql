-- =============================================================================
-- 0452_campaigns_correction_after_publication.sql
-- L4K line 01 (jalons/l4k/01.md; l4k/modele.md §2, §3; 09 RG7, RG8, RG94, RG103, CA6, CA7, Q12, cas limites
-- 940 and 977; 04 §5.3 campaigns, 04:603 campaign.updated).
--
-- A published or paused campaign is corrected under the two regimes of RG7, by its brand or by an agent with a
-- reason (RG94). The model of the REVISION (modele §2): the campaign keeps its state; what goes « to review »
-- is its revision, an entry of queue 7 of kind revision; the snapshot served stays byte for byte until the
-- decision (CA6, cas limite 940), and a creator never reads a revalidation column of the live row.
--   - Immediate (RG7, CA7): applications_close_on (postponed only), max_applications (raised only),
--     creators_wanted, total_budget, internal_reference. Written, no entry. Refused: 55000
--     deadline_brought_forward, cap_lowered, deadline_after_schedule (beyond a date of the snapshot or of the
--     row).
--   - Revalidation: every other field of the closed list of 0309. Written on the row, its name added to
--     campaigns.pending_revision_fields (new); sent by submit_own_campaign (recreated at the same signature):
--     an open entry kind revision, revised_fields; queue 7 shows « modifié après examen » by the kind (cas
--     limite 977). Publish: snapshot n+1 (shape unchanged), state kept, pending fields emptied, the candidates
--     told (Q12). Refuse: snapshot and state unchanged, pending fields kept.
--   - Frozen: the photos (0340 unchanged).
--   - campaign.updated on every change: {regime immediate | revalidation | published_revision, fields,
--     actor brand | agent}.
--
-- Signalled I-4 (modele §2): the member guard (0402) recreated, state constant on published and paused for
-- influx_campaign_definer and influx_campaign_review_definer alone, current_snapshot_id moved by the
-- latter alone; three SECURITY DEFINER doors recreated (submit_own_campaign, publish and reject of queue 7,
-- correct_campaign_field) and one new (save_published_campaign); matching.queue_introduction_email recreated
-- (kind campaign_revised) and matching.queue_campaign_revised_emails new, its EXECUTE for
-- influx_campaign_review_definer alone; search.visible_campaigns, search.read_open_campaign(s) and
-- ops.close_ended_campaigns recreated on the snapshot, their contracts unchanged; column grants and policies
-- of influx_campaign_definer (the nine lists, the snapshot of its own campaign), influx_campaign_review_definer
-- (the revision entry), influx_maintenance_definer (the closure withdraws a revision), influx_intro_owner
-- (the queue line campaign.updated).
--
-- 1. The columns: campaigns.pending_revision_fields; review_entry_kind, kind and revised_fields of an entry;
--    introduction_email_kind campaign_revised.
-- 2. The rights (column grants, policies).
-- 3. The helpers: campaign_field_regime, check_immediate_change, apply_campaign_field (invoker).
-- 4. The guard (0402) and the closure trigger.
-- 5. The brand: save_published_campaign, submit_own_campaign.
-- 6. INFLUX: correct_campaign_field, publish and reject of queue 7.
-- 7. Q12: queue_introduction_email, queue_campaign_revised_emails.
-- 8. The creator: served_creator_view, visible_campaigns, read_open_campaign(s); close_ended_campaigns.
-- 9. End-state assertions.
--
-- Errors: 22023 field_code, value, unchanged; 42501 forbidden; 55000 campaign_not_editable,
-- deadline_brought_forward, cap_lowered, deadline_after_schedule, revision_pending, nothing_to_submit,
-- campaign_state, stale_token; 55P03 no_live_claim (an agent on a revision he does not hold).
--
-- Micro-gaps:
--   EC-L4K-01-1  the file bears the name of the prompt (correction_after_publication), modele §2 names it
--                published_revision: same number, same content.
--   EC-L4K-01-2  the prompt says « pending_review » for a revalidation; the decision of A (modele §2) keeps the
--                state and puts the revision in queue 7: the entry, not the state, is « to review ».
--   EC-L4K-01-3  a revision entry gathers every pending field of the row (the brand's ones not yet sent
--                included when an agent opens it): the snapshot is taken from the whole row.
--   EC-L4K-01-4  the publication of a revision checks neither calendar_passed nor the live cap (the campaign
--                is already live); its responsible salesperson is kept when none is given.
--   EC-L4K-01-5  the optional second opinion (first_review_campaign_entry) stays on a submission: a revision
--                is decided by the holder of its claim alone (D84).
--   EC-L4K-01-6  the immediate checks read the row and the snapshot before the write; a revalidation date of
--                the same call is held by the constraint of the table (23514).
--   EC-L4K-01-7  campaign_revised is queued with the event type campaign.updated; its key carries the event
--                id (one e-mail per publication of a revision).
--
-- ROLLBACK: recreate from 0402 the guard, from 0339 submit_own_campaign, from 0309 correct_campaign_field and
-- ops.close_ended_campaigns, from 0313 publish_campaign_review_entry, from 0308 reject_campaign_review_entry,
-- from 0406 queue_introduction_email, from 0419 visible_campaigns and read_open_campaign, from 0425
-- read_open_campaigns; drop save_published_campaign, queue_campaign_revised_emails, served_creator_view,
-- apply_campaign_field, check_immediate_change, campaign_field_regime, withdraw_open_revision and its trigger;
-- drop the policies named *_l4k_*; drop columns revised_fields, kind (and type review_entry_kind),
-- pending_revision_fields; the value campaign_revised of introduction_email_kind stays (an enum value is not
-- dropped).
-- =============================================================================

-- 1. The columns (modele §2, §3) -----------------------------------------------------------------------------

alter table campaigns.campaigns
  add column if not exists pending_revision_fields text[] not null default '{}';

alter table campaigns.campaigns drop constraint if exists campaigns_pending_revision_fields;
alter table campaigns.campaigns add constraint campaigns_pending_revision_fields
  check (pending_revision_fields <@ array[
           'title', 'campaign_type', 'public_summary', 'brief', 'product_description', 'product_sector',
           'restrictions', 'product_value_band', 'shipping_costs_borne_by', 'usage_rights',
           'usage_rights_duration', 'exclusivity', 'content_review_delay', 'audience_gender', 'currency',
           'remuneration_kind', 'budget_band', 'product_is_sent', 'creator_keeps_product', 'content_due_on',
           'starts_on', 'ends_on', 'key_messages', 'deliverables', 'usage_rights_territory',
           'audience_countries', 'audience_languages', 'audience_bands', 'audience_age_bands',
           'audience_topics', 'requested_items']::text[]);

comment on column campaigns.campaigns.pending_revision_fields is
  'l4k/modele.md §2 (0452): the revalidation fields written on a published or paused campaign since its '
  'last snapshot, not yet published; emptied by the publication of its revision. Never read by a creator.';

do $$
begin
  create type campaigns.review_entry_kind as enum ('submission', 'revision');
exception when duplicate_object then
  null;
end
$$;

alter table campaigns.campaign_review_entries
  add column if not exists kind campaigns.review_entry_kind not null default 'submission',
  add column if not exists revised_fields text[];

alter table campaigns.campaign_review_entries drop constraint if exists campaign_review_entries_revised_fields;
alter table campaigns.campaign_review_entries add constraint campaign_review_entries_revised_fields
  check ((kind = 'revision') = (revised_fields is not null and pg_catalog.cardinality(revised_fields) > 0));

comment on column campaigns.campaign_review_entries.kind is
  'l4k/modele.md §2 (0452): submission (a draft or rejected campaign sent) or revision (the revalidation '
  'fields of a published or paused campaign: « modifié après examen », cas limite 977).';
comment on column campaigns.campaign_review_entries.revised_fields is
  'l4k/modele.md §2 (0452): the fields of a revision, null for a submission.';

alter type matching.introduction_email_kind add value if not exists 'campaign_revised';

-- 2. The rights ------------------------------------------------------------------------------------------------

-- 2.1 the new columns, read by the members and INFLUX as the rest of the row and of the entry
grant select (pending_revision_fields) on campaigns.campaigns
  to influx_advertiser, influx_agent, influx_admin, influx_campaign_definer,
     influx_campaign_review_definer;
grant select (kind, revised_fields) on campaigns.campaign_review_entries
  to influx_advertiser, influx_agent, influx_admin, influx_campaign_definer,
     influx_campaign_review_definer;

-- 2.2 the brand's door writes the fields of a published or paused campaign (modele §2); never its state
-- but by the passages of 0309, never current_snapshot_id, first_published_at nor owner_agent_id
grant select (internal_reference, restrictions, audience_gender_code, total_budget_minor, max_applications,
              content_due_on, current_snapshot_id)
   on campaigns.campaigns to influx_campaign_definer;
grant update (title, campaign_type_code, public_summary, brief, internal_reference,
              product_description, sector_code, restrictions, product_is_sent,
              product_value_band_code, creator_keeps_product, shipping_costs_borne_by,
              usage_rights_code, usage_rights_duration_band, usage_rights_territory_scope,
              exclusivity_band, content_review_delay, audience_gender_code, currency,
              remuneration_kind, per_creator_budget_band_code, creators_wanted, total_budget_minor,
              applications_close_on, content_due_on, starts_on, ends_on, max_applications,
              pending_revision_fields)
   on campaigns.campaigns to influx_campaign_definer;
grant update (pending_revision_fields) on campaigns.campaigns to influx_campaign_review_definer;

-- the nine lists, replaced in a block on its own campaign
do $$
declare
  l text;
begin
  foreach l in array array['campaign_key_messages', 'campaign_deliverables', 'campaign_usage_territories',
                           'campaign_audience_countries', 'campaign_audience_languages',
                           'campaign_audience_bands', 'campaign_audience_age_bands', 'campaign_topics',
                           'campaign_requested_items']
  loop
    execute format('grant select, insert, delete on campaigns.%I to influx_campaign_definer', l);
    execute format('drop policy if exists %I on campaigns.%I', l || '_campaign_definer_select', l);
    execute format('create policy %I on campaigns.%I for select to influx_campaign_definer '
                   'using (exists (select 1 from campaigns.campaigns c where c.id = campaign_id '
                   'and c.advertiser_account_id = (select influx.current_account_id())))',
                   l || '_campaign_definer_select', l);
    execute format('drop policy if exists %I on campaigns.%I', l || '_l4k_campaign_definer_insert', l);
    execute format('create policy %I on campaigns.%I for insert to influx_campaign_definer '
                   'with check (exists (select 1 from campaigns.campaigns c where c.id = campaign_id '
                   'and c.advertiser_account_id = (select influx.current_account_id())))',
                   l || '_l4k_campaign_definer_insert', l);
    execute format('drop policy if exists %I on campaigns.%I', l || '_l4k_campaign_definer_delete', l);
    execute format('create policy %I on campaigns.%I for delete to influx_campaign_definer '
                   'using (exists (select 1 from campaigns.campaigns c where c.id = campaign_id '
                   'and c.advertiser_account_id = (select influx.current_account_id())))',
                   l || '_l4k_campaign_definer_delete', l);
  end loop;
end
$$;

-- the checks of the lists (format of a network, requested item active), read as the brand's door
grant select (code, network_code) on reference.formats to influx_campaign_definer;
drop policy if exists formats_l4k_campaign_definer_select on reference.formats;
create policy formats_l4k_campaign_definer_select on reference.formats
  for select to influx_campaign_definer using (true);
grant select (code, is_active) on campaigns.requested_items to influx_campaign_definer;
drop policy if exists requested_items_l4k_campaign_definer_select on campaigns.requested_items;
create policy requested_items_l4k_campaign_definer_select on campaigns.requested_items
  for select to influx_campaign_definer using (true);

-- the dates of the version served (deadline_after_schedule) and the default cap (cap_lowered)
grant select (id, campaign_id, payload) on campaigns.campaign_published_snapshots to influx_campaign_definer;
-- the agent's door compares the served dates too, and a revision diffs the served payload (Q12)
grant select (payload) on campaigns.campaign_published_snapshots to influx_campaign_review_definer;
drop policy if exists campaign_published_snapshots_l4k_campaign_definer_select
  on campaigns.campaign_published_snapshots;
create policy campaign_published_snapshots_l4k_campaign_definer_select
  on campaigns.campaign_published_snapshots
  for select to influx_campaign_definer
  using (exists (select 1 from campaigns.campaigns c
                  where c.id = campaign_published_snapshots.campaign_id
                    and c.current_snapshot_id = campaign_published_snapshots.id
                    and c.advertiser_account_id = (select influx.current_account_id())));
drop policy if exists operational_settings_l4k_campaign_definer_select on backoffice.operational_settings;
create policy operational_settings_l4k_campaign_definer_select on backoffice.operational_settings
  for select to influx_campaign_definer
  using (key = 'application_max_active_per_campaign');

-- the revision sent: its entry (kind, fields), read back
grant insert (kind, revised_fields) on campaigns.campaign_review_entries to influx_campaign_definer;
grant select (created_at) on campaigns.campaign_review_entries to influx_campaign_definer;

-- 2.3 INFLUX: an agent's revalidation opens the revision entry or adds its field (RG94, modele §2)
grant insert (campaign_id, advertiser_account_id, kind, revised_fields)
   on campaigns.campaign_review_entries to influx_campaign_review_definer;
grant update (revised_fields) on campaigns.campaign_review_entries to influx_campaign_review_definer;
grant select (created_at) on campaigns.campaign_review_entries to influx_campaign_review_definer;
drop policy if exists campaign_review_entries_l4k_review_definer_insert on campaigns.campaign_review_entries;
create policy campaign_review_entries_l4k_review_definer_insert on campaigns.campaign_review_entries
  for insert to influx_campaign_review_definer
  with check (state = 'open' and kind = 'revision'
              and advertiser_account_id is distinct from (select influx.current_account_id()));
-- the deadlines of the entry (its trigger, invoker) and the default cap
grant select (queue_code, business_hours, target_decision_minutes, escalate_after_minutes, is_active)
   on backoffice.sla_policies to influx_campaign_review_definer;
grant execute on function backoffice.business_deadline(text, timestamptz, integer)
  to influx_campaign_review_definer;
drop policy if exists sla_policies_l4k_campaign_review_definer_select on backoffice.sla_policies;
create policy sla_policies_l4k_campaign_review_definer_select on backoffice.sla_policies
  for select to influx_campaign_review_definer using (queue_code = 'campaigns');
drop policy if exists operational_settings_l4k_campaign_review_definer_select
  on backoffice.operational_settings;
create policy operational_settings_l4k_campaign_review_definer_select on backoffice.operational_settings
  for select to influx_campaign_review_definer
  using (key in ('campaign_enhanced_review_minutes', 'application_max_active_per_campaign'));

-- 2.4 the automatic closure: the snapshot's endsOn, and the open revision withdrawn
grant select (current_snapshot_id) on campaigns.campaigns to influx_maintenance_definer;
grant select (id, payload) on campaigns.campaign_published_snapshots to influx_maintenance_definer;
-- the erasure closes a campaign too (0306): the trigger of §4 reads the kind of its open entry
grant select (kind) on campaigns.campaign_review_entries to influx_privacy_definer;
drop policy if exists campaign_published_snapshots_l4k_maintenance_definer_select
  on campaigns.campaign_published_snapshots;
create policy campaign_published_snapshots_l4k_maintenance_definer_select
  on campaigns.campaign_published_snapshots
  for select to influx_maintenance_definer
  using (exists (select 1 from campaigns.campaigns c
                  where c.id = campaign_published_snapshots.campaign_id
                    and c.current_snapshot_id = campaign_published_snapshots.id
                    and c.status in ('published', 'paused')));
grant select (id, campaign_id, state, kind) on campaigns.campaign_review_entries
  to influx_maintenance_definer;
grant update (state, closed_at, claimed_by_account_id, claimed_at, claim_expires_at)
   on campaigns.campaign_review_entries to influx_maintenance_definer;
drop policy if exists campaign_review_entries_l4k_maintenance_definer_select
  on campaigns.campaign_review_entries;
create policy campaign_review_entries_l4k_maintenance_definer_select on campaigns.campaign_review_entries
  for select to influx_maintenance_definer using (state = 'open' and kind = 'revision');
drop policy if exists campaign_review_entries_l4k_maintenance_definer_withdraw
  on campaigns.campaign_review_entries;
create policy campaign_review_entries_l4k_maintenance_definer_withdraw on campaigns.campaign_review_entries
  for update to influx_maintenance_definer
  using (state = 'open' and kind = 'revision')
  with check (state = 'withdrawn' and closed_at is not null and claimed_by_account_id is null);

-- 2.5 the record and the feed read the two immediate fields a creator sees on the row
grant select (creators_wanted) on campaigns.campaigns to influx_campaign_feed_definer;

-- 2.6 Q12: the queue line of campaign_revised (event type campaign.updated, EC-L4K-01-7)
drop policy if exists outbox_events_intro_owner_insert on leads.outbox_events;
create policy outbox_events_intro_owner_insert on leads.outbox_events
  for insert to influx_intro_owner
  with check (status = 'pending' and attempts = 0 and not dry_run and priority = 100
              and destination = 'brevo_transactional'
              and event_type in ('introduction.approved', 'introduction.identity_revealed',
                                 'introduction.rejected', 'introduction.party_declined',
                                 'introduction.expired', 'introduction.reminder_sent',
                                 'campaign.updated')
              and idempotency_key like 'introduction.email:%');

-- 3. The helpers, owned by influx_campaign_review_definer, invoker -------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_review_definer', current_user);
end
$$;
grant create on schema campaigns to influx_campaign_review_definer;
set role influx_campaign_review_definer;

-- 3.1 RG7: the regime of a field of the closed list of 0309; null for a code outside it
create or replace function campaigns.campaign_field_regime(p_field_code text)
returns text
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
           when p_field_code in ('applications_close_on', 'max_applications', 'creators_wanted',
                                 'total_budget', 'internal_reference') then 'immediate'
           when p_field_code in ('title', 'campaign_type', 'public_summary', 'brief', 'product_description',
                                 'product_sector', 'restrictions', 'product_value_band',
                                 'shipping_costs_borne_by', 'usage_rights', 'usage_rights_duration',
                                 'exclusivity', 'content_review_delay', 'audience_gender', 'currency',
                                 'remuneration_kind', 'budget_band', 'product_is_sent',
                                 'creator_keeps_product', 'content_due_on', 'starts_on', 'ends_on',
                                 'key_messages', 'deliverables', 'usage_rights_territory',
                                 'audience_countries', 'audience_languages', 'audience_bands',
                                 'audience_age_bands', 'audience_topics', 'requested_items')
             then 'revalidation'
         end
$$;

comment on function campaigns.campaign_field_regime(text) is
  '09 RG7, l4k/modele.md §2 (0452): immediate (applications_close_on, max_applications, creators_wanted, '
  'total_budget, internal_reference), revalidation (every other field of correct_campaign_field), null '
  'outside the closed list. SECURITY INVOKER owned by influx_campaign_review_definer; EXECUTE for '
  'influx_campaign_definer.';

-- 3.2 CA7: the deadline postponed only, within the dates of the snapshot and of the row; the cap raised
-- only (null is the default application_max_active_per_campaign)
create or replace function campaigns.check_immediate_change(
  p_campaign_id  uuid,
  p_field_code   text,
  p_value        jsonb)
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_type     text := pg_catalog.jsonb_typeof(p_value);
  v_row      record;
  v_date     date;
  v_int      bigint;
  v_bound    date;
  v_default  integer;
begin
  select c.applications_close_on, c.content_due_on, c.starts_on, c.ends_on, c.max_applications,
         s.payload
    into v_row
    from campaigns.campaigns c
    left join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
   where c.id = p_campaign_id;

  if p_field_code = 'applications_close_on' then
    if v_type is null or v_type = 'null' then
      raise exception 'deadline_brought_forward'
        using errcode = 'object_not_in_prerequisite_state', detail = 'deadline_brought_forward';
    end if;
    if v_type <> 'string' or (p_value #>> '{}') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
    end if;
    begin
      v_date := (p_value #>> '{}')::date;
    exception when data_exception then
      raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
    end;
    if v_date < v_row.applications_close_on then
      raise exception 'deadline_brought_forward'
        using errcode = 'object_not_in_prerequisite_state', detail = 'deadline_brought_forward';
    end if;
    v_bound := least(v_row.content_due_on, v_row.starts_on, v_row.ends_on,
                     (v_row.payload ->> 'contentDueOn')::date, (v_row.payload ->> 'startsOn')::date,
                     (v_row.payload ->> 'endsOn')::date);
    if v_date > v_bound then
      raise exception 'deadline_after_schedule'
        using errcode = 'object_not_in_prerequisite_state', detail = 'deadline_after_schedule';
    end if;
  elsif p_field_code = 'max_applications' then
    if v_type is null or v_type = 'null' then
      v_int := null;
    elsif v_type = 'number' and (p_value #>> '{}') ~ '^-?[0-9]{1,15}$' then
      v_int := (p_value #>> '{}')::bigint;
    else
      raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
    end if;
    select (s.value)::integer into v_default
      from backoffice.operational_settings s
     where s.key = 'application_max_active_per_campaign';
    if coalesce(v_int, v_default) < coalesce(v_row.max_applications::integer, v_default) then
      raise exception 'cap_lowered'
        using errcode = 'object_not_in_prerequisite_state', detail = 'cap_lowered';
    end if;
  end if;
end
$$;

comment on function campaigns.check_immediate_change(uuid, text, jsonb) is
  '09 RG7, CA7, l4k/modele.md §2 (0452): before the write of an immediate field of a published or paused '
  'campaign. applications_close_on: null or earlier 55000 deadline_brought_forward, later than the least of '
  'content_due_on, starts_on, ends_on of the row and of the current snapshot 55000 deadline_after_schedule; '
  'max_applications: lower than the current cap (null = application_max_active_per_campaign) 55000 '
  'cap_lowered; 22023 value for a value of another type. Other fields: nothing. SECURITY INVOKER owned by '
  'influx_campaign_review_definer; EXECUTE for influx_campaign_definer.';

-- 3.3 The write of one field, typed (22023 field_code, value): the block (1) and (3) of 0309's
-- correct_campaign_field, shared by the brand's door and the agent's; a constraint refuses with its code
create or replace function campaigns.apply_campaign_field(
  p_campaign_id  uuid,
  p_field_code   text,
  p_value        jsonb)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  c_scalar_text  constant text[] := array[
    'title', 'campaign_type', 'public_summary', 'brief', 'internal_reference',
    'product_description', 'product_sector', 'restrictions', 'product_value_band',
    'shipping_costs_borne_by', 'usage_rights', 'usage_rights_duration', 'exclusivity',
    'content_review_delay', 'audience_gender', 'currency', 'remuneration_kind', 'budget_band'];
  c_scalar_bool  constant text[] := array['product_is_sent', 'creator_keeps_product'];
  c_scalar_int   constant text[] := array['creators_wanted', 'total_budget', 'max_applications'];
  c_scalar_date  constant text[] := array[
    'applications_close_on', 'content_due_on', 'starts_on', 'ends_on'];
  c_lists        constant text[] := array[
    'key_messages', 'deliverables', 'usage_rights_territory', 'audience_countries',
    'audience_languages', 'audience_bands', 'audience_age_bands', 'audience_topics',
    'requested_items'];
  v_type     text := pg_catalog.jsonb_typeof(p_value);
  v_text     text;
  v_bool     boolean;
  v_int      bigint;
  v_date     date;
  v_codes    text[];
begin
  if p_field_code is null
     or not (p_field_code = any (c_scalar_text || c_scalar_bool || c_scalar_int || c_scalar_date
                                 || c_lists)) then
    raise exception 'field_code' using errcode = 'invalid_parameter_value', detail = 'field_code';
  end if;

  if p_field_code <> all (c_lists) and v_type is not null and v_type <> 'null' then
    if p_field_code = any (c_scalar_text) and v_type = 'string' then
      v_text := p_value #>> '{}';
    elsif p_field_code = any (c_scalar_bool) and v_type = 'boolean' then
      v_bool := (p_value #>> '{}') = 'true';
    elsif p_field_code = any (c_scalar_int) and v_type = 'number'
          and (p_value #>> '{}') ~ '^-?[0-9]{1,15}$' then
      v_int := (p_value #>> '{}')::bigint;
    elsif p_field_code = any (c_scalar_date) and v_type = 'string'
          and (p_value #>> '{}') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      begin
        v_date := (p_value #>> '{}')::date;
      exception when data_exception then
        raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
      end;
    else
      raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
    end if;
    if p_field_code = 'remuneration_kind'
       and v_text not in ('cash', 'cash_and_gift', 'gift_only', 'affiliate') then
      raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
    end if;
    if p_field_code in ('creators_wanted', 'max_applications') and v_int not between 0 and 32767 then
      raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
    end if;
  end if;

  case p_field_code
    when 'title' then
      update campaigns.campaigns c set title = v_text where c.id = p_campaign_id;
    when 'campaign_type' then
      update campaigns.campaigns c set campaign_type_code = v_text where c.id = p_campaign_id;
    when 'public_summary' then
      update campaigns.campaigns c set public_summary = v_text where c.id = p_campaign_id;
    when 'brief' then
      update campaigns.campaigns c set brief = v_text where c.id = p_campaign_id;
    when 'internal_reference' then
      update campaigns.campaigns c set internal_reference = v_text where c.id = p_campaign_id;
    when 'product_description' then
      update campaigns.campaigns c set product_description = v_text where c.id = p_campaign_id;
    when 'product_sector' then
      update campaigns.campaigns c set sector_code = v_text where c.id = p_campaign_id;
    when 'restrictions' then
      update campaigns.campaigns c set restrictions = v_text where c.id = p_campaign_id;
    when 'product_value_band' then
      update campaigns.campaigns c set product_value_band_code = v_text where c.id = p_campaign_id;
    when 'shipping_costs_borne_by' then
      update campaigns.campaigns c set shipping_costs_borne_by = v_text where c.id = p_campaign_id;
    when 'usage_rights' then
      update campaigns.campaigns c set usage_rights_code = v_text where c.id = p_campaign_id;
    when 'usage_rights_duration' then
      update campaigns.campaigns c set usage_rights_duration_band = v_text
       where c.id = p_campaign_id;
    when 'exclusivity' then
      update campaigns.campaigns c set exclusivity_band = v_text where c.id = p_campaign_id;
    when 'content_review_delay' then
      update campaigns.campaigns c set content_review_delay = v_text where c.id = p_campaign_id;
    when 'audience_gender' then
      update campaigns.campaigns c set audience_gender_code = v_text where c.id = p_campaign_id;
    when 'currency' then
      -- l3b/modele §1: changing the currency empties both bands in the same write
      update campaigns.campaigns c
         set currency = v_text, product_value_band_code = null, per_creator_budget_band_code = null
       where c.id = p_campaign_id;
    when 'remuneration_kind' then
      update campaigns.campaigns c set remuneration_kind = v_text::campaigns.remuneration_kind
       where c.id = p_campaign_id;
    when 'budget_band' then
      update campaigns.campaigns c set per_creator_budget_band_code = v_text
       where c.id = p_campaign_id;
    when 'product_is_sent' then
      update campaigns.campaigns c set product_is_sent = v_bool where c.id = p_campaign_id;
    when 'creator_keeps_product' then
      update campaigns.campaigns c set creator_keeps_product = v_bool where c.id = p_campaign_id;
    when 'creators_wanted' then
      update campaigns.campaigns c set creators_wanted = v_int::smallint where c.id = p_campaign_id;
    when 'total_budget' then
      update campaigns.campaigns c set total_budget_minor = v_int where c.id = p_campaign_id;
    when 'max_applications' then
      update campaigns.campaigns c set max_applications = v_int::smallint where c.id = p_campaign_id;
    when 'applications_close_on' then
      update campaigns.campaigns c set applications_close_on = v_date where c.id = p_campaign_id;
    when 'content_due_on' then
      update campaigns.campaigns c set content_due_on = v_date where c.id = p_campaign_id;
    when 'starts_on' then
      update campaigns.campaigns c set starts_on = v_date where c.id = p_campaign_id;
    when 'ends_on' then
      update campaigns.campaigns c set ends_on = v_date where c.id = p_campaign_id;
    when 'key_messages' then
      v_codes := campaigns.json_code_list(p_value);
      delete from campaigns.campaign_key_messages m where m.campaign_id = p_campaign_id;
      insert into campaigns.campaign_key_messages (campaign_id, position, body)
      select p_campaign_id, t.o::smallint, t.e from unnest(v_codes) with ordinality t (e, o);
    when 'deliverables' then
      if v_type is not null and v_type <> 'null'
         and (v_type <> 'array' or pg_catalog.jsonb_array_length(p_value) > 50
              or exists (select 1 from pg_catalog.jsonb_array_elements(p_value) t (e)
                          where pg_catalog.jsonb_typeof(t.e) <> 'object'
                             or pg_catalog.jsonb_typeof(t.e -> 'networkCode')
                                  is distinct from 'string'
                             or pg_catalog.jsonb_typeof(t.e -> 'formatCode')
                                  is distinct from 'string'
                             or pg_catalog.jsonb_typeof(t.e -> 'quantity')
                                  is distinct from 'number'
                             or coalesce((t.e ->> 'quantity') !~ '^[0-9]{1,4}$', true))) then
        raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
      end if;
      delete from campaigns.campaign_deliverables d where d.campaign_id = p_campaign_id;
      if v_type = 'array' then
        insert into campaigns.campaign_deliverables
          (campaign_id, slot, network_code, format_code, quantity)
        select p_campaign_id, t.o::smallint, t.e ->> 'networkCode', t.e ->> 'formatCode',
               (t.e ->> 'quantity')::smallint
          from pg_catalog.jsonb_array_elements(p_value) with ordinality t (e, o);
      end if;
    when 'usage_rights_territory' then
      if v_type is distinct from 'object'
         or pg_catalog.jsonb_typeof(p_value -> 'scope') not in ('string', 'null')
         or (p_value ? 'scope') is not true then
        raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
      end if;
      v_codes := campaigns.json_code_list(p_value -> 'countries');
      update campaigns.campaigns c set usage_rights_territory_scope = p_value ->> 'scope'
       where c.id = p_campaign_id;
      delete from campaigns.campaign_usage_territories u where u.campaign_id = p_campaign_id;
      insert into campaigns.campaign_usage_territories (campaign_id, slot, country_code)
      select p_campaign_id, t.o::smallint, t.e from unnest(v_codes) with ordinality t (e, o);
    when 'audience_countries' then
      v_codes := campaigns.json_code_list(p_value);
      delete from campaigns.campaign_audience_countries a where a.campaign_id = p_campaign_id;
      insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
      select p_campaign_id, t.o::smallint, t.e from unnest(v_codes) with ordinality t (e, o);
    when 'audience_languages' then
      v_codes := campaigns.json_code_list(p_value);
      delete from campaigns.campaign_audience_languages l where l.campaign_id = p_campaign_id;
      insert into campaigns.campaign_audience_languages (campaign_id, language_code)
      select p_campaign_id, t.e from unnest(v_codes) t (e);
    when 'audience_bands' then
      v_codes := campaigns.json_code_list(p_value);
      delete from campaigns.campaign_audience_bands b where b.campaign_id = p_campaign_id;
      insert into campaigns.campaign_audience_bands (campaign_id, audience_band_code)
      select p_campaign_id, t.e from unnest(v_codes) t (e);
    when 'audience_age_bands' then
      v_codes := campaigns.json_code_list(p_value);
      delete from campaigns.campaign_audience_age_bands g where g.campaign_id = p_campaign_id;
      insert into campaigns.campaign_audience_age_bands (campaign_id, age_band_code)
      select p_campaign_id, t.e from unnest(v_codes) t (e);
    when 'audience_topics' then
      v_codes := campaigns.json_code_list(p_value);
      delete from campaigns.campaign_topics t where t.campaign_id = p_campaign_id;
      insert into campaigns.campaign_topics (campaign_id, slot, topic_code)
      select p_campaign_id, t.o::smallint, t.e from unnest(v_codes) with ordinality t (e, o);
    when 'requested_items' then
      v_codes := campaigns.json_code_list(p_value);
      delete from campaigns.campaign_requested_items r where r.campaign_id = p_campaign_id;
      insert into campaigns.campaign_requested_items (campaign_id, slot, item_code)
      select p_campaign_id, t.o::smallint, t.e from unnest(v_codes) with ordinality t (e, o);
  end case;
end
$$;

comment on function campaigns.apply_campaign_field(uuid, text, jsonb) is
  'l4k/modele.md §2 (0452): writes ONE field of the closed list of 0309 (typed: 22023 field_code, value; '
  'a list replaced in a block, the currency emptying both bands); the rights are the caller''s. SECURITY '
  'INVOKER owned by influx_campaign_review_definer; EXECUTE for influx_campaign_definer.';

revoke all on function campaigns.campaign_field_regime(text),
                       campaigns.check_immediate_change(uuid, text, jsonb),
                       campaigns.apply_campaign_field(uuid, text, jsonb),
                       campaigns.campaign_field_value(uuid, text),
                       campaigns.json_code_list(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function campaigns.campaign_field_regime(text),
                          campaigns.check_immediate_change(uuid, text, jsonb),
                          campaigns.apply_campaign_field(uuid, text, jsonb),
                          campaigns.campaign_field_value(uuid, text),
                          campaigns.json_code_list(jsonb)
  to influx_campaign_definer;

-- 6.1 The agent's correction (09 RG94, CA60; modele §2), recreated from 0309 at the same signature: open to
-- published and paused under RG7; a revalidation field joins the revision (opened, or held by the caller)
create or replace function campaigns.correct_campaign_field(
  p_campaign_id       uuid,
  p_field_code        text,
  p_value             jsonb,
  p_reason_code       text,
  p_internal_comment  text)
returns table (
  intervention_id  uuid,
  review_token     text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  c_scalar_text  constant text[] := array[
    'title', 'campaign_type', 'public_summary', 'brief', 'internal_reference',
    'product_description', 'product_sector', 'restrictions', 'product_value_band',
    'shipping_costs_borne_by', 'usage_rights', 'usage_rights_duration', 'exclusivity',
    'content_review_delay', 'audience_gender', 'currency', 'remuneration_kind', 'budget_band'];
  c_scalar_bool  constant text[] := array['product_is_sent', 'creator_keeps_product'];
  c_scalar_int   constant text[] := array['creators_wanted', 'total_budget', 'max_applications'];
  c_scalar_date  constant text[] := array[
    'applications_close_on', 'content_due_on', 'starts_on', 'ends_on'];
  c_lists        constant text[] := array[
    'key_messages', 'deliverables', 'usage_rights_territory', 'audience_countries',
    'audience_languages', 'audience_bands', 'audience_age_bands', 'audience_topics',
    'requested_items'];
  v_caller   uuid := campaigns.require_campaign_agent(false);
  v_status   text;
  v_regime   text := campaigns.campaign_field_regime(p_field_code);
  v_live     boolean;
  v_entry    uuid;
  v_first    uuid;
  v_row      record;
  v_type     text := pg_catalog.jsonb_typeof(p_value);
  v_text     text;
  v_int      bigint;
  v_date     date;
  v_old      jsonb;
  v_new      jsonb;
  v_pending  text[];
  v_id       uuid;
begin
  perform campaigns.check_intervention_reason(p_reason_code, p_internal_comment);
  -- never the state, the declaration nor the account (modele §6): the closed list of fields
  if p_field_code is null
     or not (p_field_code = any (c_scalar_text || c_scalar_bool || c_scalar_int || c_scalar_date
                                 || c_lists)) then
    raise exception 'field_code' using errcode = 'invalid_parameter_value', detail = 'field_code';
  end if;

  -- (1) the value, typed before anything is locked (22023 value)
  if p_field_code <> all (c_lists) and v_type is not null and v_type <> 'null' then
    if p_field_code = any (c_scalar_text) and v_type = 'string' then
      v_text := p_value #>> '{}';
    elsif p_field_code = any (c_scalar_bool) and v_type = 'boolean' then
      null;
    elsif p_field_code = any (c_scalar_int) and v_type = 'number'
          and (p_value #>> '{}') ~ '^-?[0-9]{1,15}$' then
      v_int := (p_value #>> '{}')::bigint;
    elsif p_field_code = any (c_scalar_date) and v_type = 'string'
          and (p_value #>> '{}') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      begin
        v_date := (p_value #>> '{}')::date;
      exception when data_exception then
        raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
      end;
    else
      raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
    end if;
    if p_field_code = 'remuneration_kind'
       and v_text not in ('cash', 'cash_and_gift', 'gift_only', 'affiliate') then
      raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
    end if;
    if p_field_code in ('creators_wanted', 'max_applications') and v_int not between 0 and 32767 then
      raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
    end if;
  end if;

  -- (2) the state, then the locks in the order of the decisions (EC-L3C-04-9): the entry first (the
  -- caller's live claim, no opinion yet), then the campaign
  select c.status::text into v_status
    from campaigns.campaigns c
   where c.id = p_campaign_id and c.advertiser_account_id is distinct from v_caller;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  v_live := v_status in ('published', 'paused');
  if v_status = 'pending_review' or (v_live and v_regime = 'revalidation') then
    select e.id into v_entry
      from campaigns.campaign_review_entries e
     where e.campaign_id = p_campaign_id and e.state = 'open';
    if v_entry is null and not v_live then
      raise exception 'campaign_not_correctable'
        using errcode = 'object_not_in_prerequisite_state', detail = v_status;
    end if;
    if v_entry is not null then
      -- 42501 a held account or the first reviewer, 55P03 without the caller's live claim
      perform campaigns.lock_held_campaign_review_entry(v_entry, v_caller);
      select e.first_reviewed_by_account_id into v_first
        from campaigns.campaign_review_entries e
       where e.id = v_entry;
      -- modele §3: the second examination bears on the version seen
      if v_first is not null then
        raise exception 'first_review_given'
          using errcode = 'object_not_in_prerequisite_state', detail = 'first_review_given';
      end if;
    end if;
  end if;
  select * into v_row from campaigns.lock_campaign_for_agent(p_campaign_id, v_caller);
  -- Q1, RG7: draft, rejected, the pending campaign whose entry the caller holds, published or paused
  if v_row.status is distinct from v_status
     or v_row.status not in ('draft', 'rejected', 'pending_review', 'published', 'paused') then
    raise exception 'campaign_not_correctable'
      using errcode = 'object_not_in_prerequisite_state', detail = v_row.status;
  end if;
  -- CA7: the same rules as the brand's (modele §2)
  if v_live and v_regime = 'immediate' then
    perform campaigns.check_immediate_change(p_campaign_id, p_field_code, p_value);
  end if;

  v_old := campaigns.campaign_field_value(p_campaign_id, p_field_code);
  -- (3) the write: one column, or the list replaced in a block
  perform campaigns.apply_campaign_field(p_campaign_id, p_field_code, p_value);
  v_new := campaigns.campaign_field_value(p_campaign_id, p_field_code);
  -- EC-L3C-04-4: never an intervention (nor an e-mail) for nothing
  if v_new = v_old then
    raise exception 'unchanged' using errcode = 'invalid_parameter_value', detail = 'unchanged';
  end if;

  -- (3 bis) RG7, modele §2: a revalidation field of a live campaign waits for its revision
  if v_live and v_regime = 'revalidation' then
    update campaigns.campaigns c
       set pending_revision_fields = array(select distinct f
                                             from unnest(c.pending_revision_fields || p_field_code) f
                                            order by f)
     where c.id = p_campaign_id
    returning c.pending_revision_fields into v_pending;
    if v_entry is null then
      insert into campaigns.campaign_review_entries
        (campaign_id, advertiser_account_id, kind, revised_fields)
      values (p_campaign_id, v_row.advertiser_account_id, 'revision', v_pending)
      returning id into v_entry;
    else
      update campaigns.campaign_review_entries e
         set revised_fields = array(select distinct f
                                      from unnest(coalesce(e.revised_fields, '{}') || v_pending) f
                                     order by f)
       where e.id = v_entry and e.kind = 'revision';
    end if;
  end if;

  -- (4) the line (old and new value, reason, comment, author), the e-mail, the register
  v_id := campaigns.record_campaign_intervention(
            p_campaign_id, v_row.advertiser_account_id, 'corrected', p_field_code, v_old, v_new,
            p_reason_code, p_internal_comment, v_entry, 'corrected', 'campaign.corrected',
            pg_catalog.jsonb_build_object('field_code', p_field_code));
  -- 04:603, modele §2: every change of a live campaign, with its regime
  if v_live then
    perform audit.append('campaign.updated', 'campaign', p_campaign_id,
                         pg_catalog.jsonb_build_object('regime', v_regime,
                                                       'fields', pg_catalog.jsonb_build_array(p_field_code),
                                                       'actor', 'agent',
                                                       'intervention_id', v_id,
                                                       'entry_id', v_entry));
  end if;
  return query
    select v_id,
           case when v_entry is not null
                then campaigns.campaign_review_token(p_campaign_id) end;
end
$$;

comment on function campaigns.correct_campaign_field(uuid, text, jsonb, text, text) is
  '09 RG7, RG94, CA60; 03 C(7); modele §6 (0309), l4k/modele.md §2 (0452): an agent or an admin corrects '
  'ONE field of a draft or rejected campaign (a held account admitted), of a pending_review campaign whose '
  'entry he holds (live claim, no opinion yet), or of a published or paused one: an immediate field under '
  'the brand''s rules (check_immediate_change), a revalidation field added to pending_revision_fields and to '
  'the open revision entry (opened if none, held by the caller otherwise). The intervention (corrected, '
  'field, values, reason, comment, entry), campaign.decision (corrected: the brand informed), '
  'campaign.corrected; on a live campaign campaign.updated {regime, fields, actor agent, intervention_id, '
  'entry_id}. Returns (intervention_id, review_token of the open entry, else null). 42501 forbidden; 55P03 '
  'no_live_claim; 55000 campaign_not_correctable (DETAIL the state), first_review_given, entry_closed, '
  'deadline_brought_forward, deadline_after_schedule, cap_lowered; 22023 reason, internal_comment, '
  'field_code, value, unchanged. SECURITY DEFINER; EXECUTE for influx_agent and influx_admin.';

-- 6.2 Publication (0313), recreated at the same signature: a revision keeps the state (modele §2)
create or replace function campaigns.publish_campaign_review_entry(
  p_entry_id          uuid,
  p_review_token      text,
  p_owner_agent_id    uuid,
  p_internal_comment  text)
returns table (
  decided_at         timestamptz,
  sla_breached       boolean,
  snapshot_version   integer,
  first_publication  boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller     uuid := campaigns.require_campaign_agent(false);
  v_entry      record;
  v_revision   boolean;
  v_fields     text[];
  v_campaign   record;
  v_owner      uuid;
  v_first      uuid;
  v_mode       text;
  v_version    smallint;
  v_payload    jsonb;
  v_previous   jsonb;
  v_snapshot   uuid;
  v_decided    timestamptz;
  v_late       boolean;
  v_notified   integer := 0;
  v_decision   uuid := pg_catalog.gen_random_uuid();
  v_lead       uuid := pg_catalog.gen_random_uuid();
begin
  perform campaigns.check_campaign_review_text(p_internal_comment, 1, 1000, false,
                                               'internal_comment');
  -- (1) the entry locked, the caller's live claim, neither his own account nor a held one (42501, T14)
  select * into v_entry from campaigns.lock_held_campaign_review_entry(p_entry_id, v_caller);
  select e.kind = 'revision', e.revised_fields into v_revision, v_fields
    from campaigns.campaign_review_entries e
   where e.id = p_entry_id;

  -- (2) the campaign locked: the brand's writes are frozen meanwhile (0307)
  select c.status::text as status, c.applications_close_on, c.first_published_at, c.owner_agent_id,
         c.current_snapshot_id, coalesce(s.is_sensitive, false) as sensitive
    into v_campaign
    from campaigns.campaigns c
    left join reference.sectors s on s.code = c.sector_code
   where c.id = v_entry.campaign_id
     for update of c;
  if (not v_revision and v_campaign.status is distinct from 'pending_review')
     or (v_revision and v_campaign.status not in ('published', 'paused')) then
    raise exception 'campaign_state'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_state';
  end if;

  -- (3) the version examined (modele §1; cas limite 977)
  if p_review_token is null
     or p_review_token is distinct from campaigns.campaign_review_token(v_entry.campaign_id) then
    raise exception 'stale_token'
      using errcode = 'object_not_in_prerequisite_state', detail = 'stale_token';
  end if;

  -- (4) D84: no second person required
  select e.first_reviewed_by_account_id into v_first
    from campaigns.campaign_review_entries e
   where e.id = p_entry_id;
  v_mode := case when v_first is not null and v_first <> v_caller
                 then 'second_opinion' else 'single' end;

  -- (5) 17b §3.8: the responsible salesperson, an active internal account; a revision keeps its own when
  -- none is given (EC-L4K-01-4)
  v_owner := case when v_revision then coalesce(p_owner_agent_id, v_campaign.owner_agent_id)
                  else p_owner_agent_id end;
  if v_owner is null
     or not exists (
          select 1
            from identity.accounts a
            join identity.account_roles r  on r.account_id = a.id and r.role::text in ('agent', 'admin')
            join identity.agent_profiles p on p.account_id = a.id and p.is_active
           where a.id = v_owner
             and a.status = 'active') then
    raise exception 'owner_agent' using errcode = 'invalid_parameter_value', detail = 'owner_agent';
  end if;

  -- (6) the brand: its profile published, its account active (17b §3.8 « marque suspendue »)
  if not exists (select 1
                   from identity.accounts a
                   join profiles.advertiser_profiles p on p.account_id = a.id
                  where a.id = v_entry.advertiser_account_id
                    and a.status = 'active'
                    and p.status = 'published') then
    raise exception 'brand_not_publishable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'brand_not_publishable';
  end if;

  if not v_revision then
    -- (7) CA48: the application deadline not passed, in UTC days
    if v_campaign.applications_close_on < (pg_catalog.timezone('UTC', pg_catalog.now()))::date then
      raise exception 'calendar_passed'
        using errcode = 'object_not_in_prerequisite_state', detail = 'calendar_passed';
    end if;
    -- (8) RG15 read again under the brand's advisory lock (0307): 55000 live_campaign_cap
    perform campaigns.assert_live_campaign_cap(v_entry.advertiser_account_id);
  else
    select s.payload into v_previous
      from campaigns.campaign_published_snapshots s
     where s.id = v_campaign.current_snapshot_id;
  end if;

  -- (9) the snapshot, version n+1: the output of the creator view, nothing else (TM5.6, D78)
  v_payload := campaigns.campaign_creator_view(v_entry.campaign_id);
  select (coalesce(pg_catalog.max(p.version), 0) + 1)::smallint into v_version
    from campaigns.campaign_published_snapshots p
   where p.campaign_id = v_entry.campaign_id;
  insert into campaigns.campaign_published_snapshots
    (campaign_id, version, payload, content_hash, published_at, published_by_account_id,
     first_reviewed_by_account_id, review_entry_id)
  values (v_entry.campaign_id, v_version, v_payload,
          pg_catalog.sha256(pg_catalog.convert_to(v_payload::text, 'UTF8')), pg_catalog.now(),
          v_caller, v_first, p_entry_id)
  returning id into v_snapshot;

  -- (10) the state (the trigger of the enhanced review checks the declaration, 23514); a revision keeps
  -- published or paused and empties its pending fields (modele §2)
  if v_revision then
    update campaigns.campaigns c
       set current_snapshot_id     = v_snapshot,
           owner_agent_id          = v_owner,
           pending_revision_fields = '{}'
     where c.id = v_entry.campaign_id;
  else
    update campaigns.campaigns c
       set status              = 'published',
           current_snapshot_id = v_snapshot,
           first_published_at  = coalesce(c.first_published_at, pg_catalog.now()),
           owner_agent_id      = v_owner
     where c.id = v_entry.campaign_id;
  end if;

  update campaigns.campaign_review_entries e
     set state = 'published', decided_by_account_id = v_caller, decided_at = pg_catalog.now(),
         internal_comment = p_internal_comment, closed_at = pg_catalog.now()
   where e.id = p_entry_id
  returning e.decided_at, e.sla_breached into v_decided, v_late;

  -- (11) 09 RG93: the decision e-mail, written by the worker; ids and its code only (modele §8)
  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
  values (v_decision, 'campaign.decision', 'brevo_transactional',
          'account:' || v_entry.advertiser_account_id::text, 100,
          pg_catalog.jsonb_build_object('event_id', v_decision,
                                        'account_id', v_entry.advertiser_account_id,
                                        'campaign_id', v_entry.campaign_id,
                                        'email_code', case when v_revision then 'revision_published'
                                                           else 'published' end,
                                        'entry_id', p_entry_id),
          'campaign.decision:' || p_entry_id::text);
  -- 09 RG103, CA69: the first publication only, to Brevo and Apollo; ids only (05 RG74)
  if not v_revision and v_campaign.first_published_at is null then
    insert into leads.outbox_events
      (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
    select v_lead, 'campaign.published', d.destination,
           'account:' || v_entry.advertiser_account_id::text, 100,
           pg_catalog.jsonb_build_object('event_id', v_lead,
                                         'account_id', v_entry.advertiser_account_id,
                                         'campaign_id', v_entry.campaign_id),
           'campaign.published:' || v_entry.campaign_id::text
      from (values ('brevo_contact'::leads.outbox_destination),
                   ('apollo_contact'::leads.outbox_destination)) d (destination);
  end if;
  -- Q12 (modele §3): the candidates told when what they read changed, the two immediate fields of the
  -- row aside; a change of an internal field alone (D78) tells nobody
  if v_revision
     and (v_payload - 'applicationsCloseOn' - 'creatorsWanted')
         is distinct from (v_previous - 'applicationsCloseOn' - 'creatorsWanted') then
    v_notified := matching.queue_campaign_revised_emails(v_entry.campaign_id);
  end if;

  -- (12) the register, nominative, codes and ids only (D60); last
  if v_revision then
    perform audit.append('campaign.updated', 'campaign', v_entry.campaign_id,
                         pg_catalog.jsonb_build_object(
                           'regime', 'published_revision',
                           'fields', pg_catalog.to_jsonb(v_fields),
                           'actor', 'agent',
                           'entry_id', p_entry_id,
                           'snapshot_version', v_version,
                           'owner_agent_id', v_owner,
                           'review_mode', v_mode,
                           'candidates_notified', v_notified,
                           'late', v_late));
  else
    perform audit.append('campaign.published', 'campaign', v_entry.campaign_id,
                         pg_catalog.jsonb_build_object(
                           'entry_id', p_entry_id,
                           'snapshot_version', v_version,
                           'first_publication', v_campaign.first_published_at is null,
                           'owner_agent_id', v_owner,
                           'enhanced_review', v_campaign.sensitive,
                           'review_mode', v_mode,
                           'first_reviewed_by_account_id', v_first,
                           'late', v_late));
  end if;
  return query select v_decided, v_late, v_version::integer,
                      not v_revision and v_campaign.first_published_at is null;
end
$$;

comment on function campaigns.publish_campaign_review_entry(uuid, text, uuid, text) is
  '09 RG5, RG7, RG15, RG85, RG89, RG93, RG103, CA48, CA69, Q12; D84; 15 C6, C8; modele §2 to §4, §8 (0308, '
  '0313), l4k/modele.md §2, §3 (0452): the holder of a live claim publishes an entry of queue 7, alone. A '
  'submission (pending_review): as in 0313 (owner_agent required, calendar_passed, live_campaign_cap, '
  'published, campaign.published). A revision (published or paused, EC-L4K-01-4): neither calendar nor cap, '
  'the responsible salesperson kept when none is given; snapshot n+1 = campaign_creator_view(), the state '
  'kept, pending_revision_fields emptied; campaign.decision (email_code revision_published); when the '
  'payload, applicationsCloseOn and creatorsWanted aside, differs from the previous one, '
  'matching.queue_campaign_revised_emails (Q12); campaign.updated {regime published_revision, fields, actor '
  'agent, entry_id, snapshot_version, owner_agent_id, review_mode, candidates_notified, late}. Returns '
  '(decided_at, sla_breached, snapshot_version, first_publication). 55000 campaign_state, stale_token; '
  'SECURITY DEFINER; EXECUTE for influx_agent and influx_admin.';

-- 6.3 Refusal (0308), recreated at the same signature: a refused revision leaves the campaign as it is
create or replace function campaigns.reject_campaign_review_entry(
  p_entry_id          uuid,
  p_review_token      text,
  p_reason_code       text,
  p_member_message    text,
  p_internal_comment  text)
returns table (
  decided_at    timestamptz,
  sla_breached  boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller    uuid := campaigns.require_campaign_agent(false);
  v_requires  boolean;
  v_entry     record;
  v_revision  boolean;
  v_status    text;
  v_decided   timestamptz;
  v_late      boolean;
  v_payload   jsonb;
  v_decision  uuid := pg_catalog.gen_random_uuid();
begin
  -- RG90: a typed reason of the closed list, never a refusal without one (RG89)
  select r.requires_member_message into v_requires
    from campaigns.rejection_reasons r
   where r.code = p_reason_code and r.is_active;
  if not found then
    raise exception 'reason' using errcode = 'invalid_parameter_value', detail = 'reason';
  end if;
  -- RG90, modele §4: the message to the brand for illicit_content and other only, 20 to 500
  if v_requires then
    perform campaigns.check_campaign_review_text(p_member_message, 20, 500, true, 'member_message');
  elsif p_member_message is not null then
    raise exception 'member_message'
      using errcode = 'invalid_parameter_value', detail = 'member_message';
  end if;
  -- RG92: a comment in addition to a reason, never instead; never sent
  perform campaigns.check_campaign_review_text(p_internal_comment, 1, 1000, false,
                                               'internal_comment');

  select * into v_entry from campaigns.lock_held_campaign_review_entry(p_entry_id, v_caller);
  select e.kind = 'revision' into v_revision
    from campaigns.campaign_review_entries e
   where e.id = p_entry_id;
  select c.status::text into v_status
    from campaigns.campaigns c
   where c.id = v_entry.campaign_id
     for update of c;
  if (not v_revision and v_status is distinct from 'pending_review')
     or (v_revision and v_status not in ('published', 'paused')) then
    raise exception 'campaign_state'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_state';
  end if;
  if p_review_token is null
     or p_review_token is distinct from campaigns.campaign_review_token(v_entry.campaign_id) then
    raise exception 'stale_token'
      using errcode = 'object_not_in_prerequisite_state', detail = 'stale_token';
  end if;

  -- RG10, CA59: back to the brand, editable and submitted again; a revision leaves the state and the
  -- snapshot, its pending fields kept (modele §2)
  if not v_revision then
    update campaigns.campaigns c
       set status = 'rejected'
     where c.id = v_entry.campaign_id;
  end if;

  update campaigns.campaign_review_entries e
     set state = 'rejected', decided_by_account_id = v_caller, decided_at = pg_catalog.now(),
         rejection_reason_code = p_reason_code, member_message = p_member_message,
         internal_comment = p_internal_comment, closed_at = pg_catalog.now()
   where e.id = p_entry_id
  returning e.decided_at, e.sla_breached into v_decided, v_late;

  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
  values (v_decision, 'campaign.decision', 'brevo_transactional',
          'account:' || v_entry.advertiser_account_id::text, 100,
          pg_catalog.jsonb_build_object('event_id', v_decision,
                                        'account_id', v_entry.advertiser_account_id,
                                        'campaign_id', v_entry.campaign_id,
                                        'email_code', case when v_revision then 'revision_rejected'
                                                           else 'rejected' end,
                                        'entry_id', p_entry_id),
          'campaign.decision:' || p_entry_id::text);

  v_payload := pg_catalog.jsonb_build_object('entry_id', p_entry_id,
                                             'reason_code', p_reason_code,
                                             'late', v_late);
  if v_revision then
    v_payload := v_payload || pg_catalog.jsonb_build_object('kind', 'revision');
  end if;
  perform audit.append('campaign.rejected', 'campaign', v_entry.campaign_id, v_payload);
  return query select v_decided, v_late;
end
$$;

comment on function campaigns.reject_campaign_review_entry(uuid, text, text, text, text) is
  '09 RG7, RG10, RG89, RG90, RG92, RG93, CA48, CA59; 15 C6, C8; modele §4, §8 (0308), l4k/modele.md §2 '
  '(0452): the holder of a live claim refuses an entry of queue 7 with a reason of '
  'campaigns.rejection_reasons (message to the brand 20 to 500 characters for a reason that requires it; '
  'internal comment of 1 000 at most). A submission: the campaign rejected (RG10). A revision: the campaign, '
  'its state, its snapshot and its pending fields unchanged. The entry rejected, campaign.decision '
  '(email_code rejected or revision_rejected), campaign.rejected {entry_id, reason_code, late[, kind '
  'revision]}. Returns (decided_at, sla_breached). 22023 reason, member_message, internal_comment; 55000 '
  'campaign_state, stale_token; then the refusals of lock_held_campaign_review_entry(). SECURITY DEFINER; '
  'EXECUTE for influx_agent and influx_admin.';

reset role;
revoke create on schema campaigns from influx_campaign_review_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_review_definer', current_user);
end
$$;

-- 4. The guard (0402) and the closure trigger, as the migration role ------------------------------------------

-- The freeze, recreated from 0402: the brand's door and INFLUX write a published or paused campaign at a
-- constant state (modele §2: the revision); current_snapshot_id moves by a publication of INFLUX only.
-- Every other line as in 0402.
create or replace function campaigns.guard_campaign_member_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_role         text := current_user;
  v_campaign     uuid;
  v_status       text;
  v_next         text;
  v_withdrawing  boolean := false;
  v_allowed      boolean;
begin
  -- free: the erasure (0306) and the migration role (every role outside influx_%)
  if v_role = 'influx_privacy_definer' or v_role not like 'influx\_%' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  -- 0402: the counter of the applications (matching.count_application()), that column alone; the
  -- stored generated column is null in NEW before the row is written, and follows owner_agent_id
  if v_role = 'influx_intro_owner' then
    if tg_table_name = 'campaigns' and tg_op = 'UPDATE'
       and (pg_catalog.to_jsonb(new) - 'active_applications_count' - 'owner_agent_is_internal')
           = (pg_catalog.to_jsonb(old) - 'active_applications_count' - 'owner_agent_is_internal') then
      return new;
    end if;
    raise exception 'campaign_not_editable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
  end if;

  if tg_table_name = 'campaigns' then
    -- D99 (0339): a withdrawn campaign is written by nobody but the erasure
    if old.withdrawn_at is not null then
      raise exception 'campaign_not_editable'
        using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
    end if;
    -- 0452: the served version moves by a publication of INFLUX only (modele §2)
    if new.current_snapshot_id is distinct from old.current_snapshot_id
       and v_role <> 'influx_campaign_review_definer' then
      raise exception 'campaign_not_editable'
        using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
    end if;
    -- a BEFORE ROW trigger sees the latest version of the row it updates: its FORMER state
    v_status      := old.status::text;
    v_next        := new.status::text;
    v_withdrawing := new.withdrawn_at is not null;
  else
    if tg_op = 'DELETE' then
      v_campaign := old.campaign_id;
    else
      v_campaign := new.campaign_id;
    end if;
    -- FOR SHARE: a decision waits for this write, or this write waits for the decision. No row
    -- (a campaign not seen, a withdrawn one included): the policy of the table refuses it.
    select c.status::text into v_status
      from campaigns.campaigns c
     where c.id = v_campaign
       for share of c;
    v_next := v_status;  -- a list row moves no state
  end if;

  -- D99 (0339): the withdrawal is the brand's door's alone, of a draft, rejected or pending_review
  -- campaign, and moves no state
  if v_withdrawing
     and (v_role <> 'influx_campaign_definer' or v_next is distinct from v_status
          or v_status not in ('draft', 'rejected', 'pending_review')) then
    raise exception 'campaign_not_editable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
  end if;

  if v_status is null and v_role in ('influx_advertiser', 'influx_campaign_definer',
                                     'influx_campaign_review_definer') then
    v_allowed := true;  -- the policy decides (0303)
  else
    v_allowed := case v_role
      -- the brand writes its draft or its rejected campaign (RG7, Q1)
      when 'influx_advertiser' then
        v_status in ('draft', 'rejected')
      -- the brand's doors: the submission (0305) and the brand's passages (0309); from draft or
      -- rejected, pending_review only (a member door never writes published but by a resumption);
      -- the withdrawal of a submitted campaign, its state kept (0339); a published or paused campaign
      -- at a constant state (save_published_campaign, the revision sent, 0452)
      when 'influx_campaign_definer' then
        (v_status in ('draft', 'rejected') and v_next in (v_status, 'pending_review'))
        or (v_next = v_status and v_status in ('published', 'paused'))
        or (tg_table_name = 'campaigns'
            and ((v_status, v_next) in (('published', 'paused'), ('paused', 'published'),
                                        ('published', 'closed'), ('paused', 'closed'))))
        or (v_withdrawing and v_status = 'pending_review')
      -- INFLUX: the decisions (0308), the agent's passages and corrections (0309), a published or
      -- paused campaign at a constant state (the correction and the publication of a revision, 0452)
      when 'influx_campaign_review_definer' then
        (v_next = v_status
         and v_status in ('draft', 'rejected', 'pending_review', 'published', 'paused'))
        or (tg_table_name = 'campaigns'
            and ((v_status, v_next) in (('pending_review', 'published'),
                                        ('pending_review', 'rejected'),
                                        ('published', 'paused'), ('paused', 'published'),
                                        ('published', 'closed'), ('paused', 'closed'))))
      -- the automatic closure (RG9, 0309)
      when 'influx_maintenance_definer' then
        tg_table_name = 'campaigns' and v_next = 'closed' and v_status in ('published', 'paused')
      else false
    end;
  end if;

  if not coalesce(v_allowed, false) then
    raise exception 'campaign_not_editable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

revoke all on function campaigns.guard_campaign_member_write() from public, anon, authenticated, service_role;

-- A closed campaign withdraws its open revision (modele §2); the rights are those of the closing door
create or replace function campaigns.withdraw_open_revision()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update campaigns.campaign_review_entries e
     set state = 'withdrawn', closed_at = pg_catalog.now(), claimed_by_account_id = null,
         claimed_at = null, claim_expires_at = null
   where e.campaign_id = new.id and e.state = 'open' and e.kind = 'revision';
  return null;
end
$$;

comment on function campaigns.withdraw_open_revision() is
  'l4k/modele.md §2 (0452): AFTER UPDATE OF status of campaigns.campaigns, to closed: the open revision '
  'entry of the campaign withdrawn, its claim released, by the closing door (brand, INFLUX, worker). '
  'SECURITY INVOKER, no EXECUTE.';
revoke all on function campaigns.withdraw_open_revision() from public, anon, authenticated, service_role;

drop trigger if exists campaigns_close_withdraws_revision on campaigns.campaigns;
create trigger campaigns_close_withdraws_revision
  after update of status on campaigns.campaigns
  for each row
  when (new.status = 'closed' and old.status is distinct from new.status)
  execute function campaigns.withdraw_open_revision();

-- 5. The brand (modele §2), as influx_campaign_definer --------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_campaign_definer', current_user);
end
$$;
grant create on schema campaigns to influx_campaign_definer;
set role influx_campaign_definer;

-- 5.1 The only write of the brand on a published or paused campaign
create or replace function campaigns.save_published_campaign(p_campaign_id uuid, p_changes jsonb)
returns table (
  immediate_fields         text[],
  revalidation_fields      text[],
  pending_revision_fields  text[]
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_account  uuid := influx.current_account_id();
  v_status   text;
  v_open     boolean;
  v_key      text;
  v_regime   text;
  v_old      jsonb;
  v_new      jsonb;
  v_imm      text[] := '{}';
  v_rev      text[] := '{}';
  v_pending  text[];
begin
  -- (1) an active advertiser, his own campaign; an unknown one answers the same (T14)
  if v_account is null
     or influx.current_account_role() is distinct from 'advertiser'
     or not exists (select 1 from identity.accounts a
                     where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- (2) the changes: a non-empty object of field codes of the closed list, before anything is locked
  if p_changes is null or pg_catalog.jsonb_typeof(p_changes) <> 'object' or p_changes = '{}'::jsonb then
    raise exception 'value' using errcode = 'invalid_parameter_value', detail = 'value';
  end if;
  if exists (select 1 from pg_catalog.jsonb_object_keys(p_changes) k
              where campaigns.campaign_field_regime(k) is null) then
    raise exception 'field_code' using errcode = 'invalid_parameter_value', detail = 'field_code';
  end if;

  -- (3) the row lock serialises the brand's writes, its submission and INFLUX's decisions
  select c.status::text, c.pending_revision_fields into v_status, v_pending
    from campaigns.campaigns c
   where c.id = p_campaign_id and c.advertiser_account_id = v_account
     and c.withdrawn_at is null
     for update of c;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if v_status not in ('published', 'paused') then
    raise exception 'campaign_not_editable'
      using errcode = 'object_not_in_prerequisite_state', detail = v_status;
  end if;
  v_open := exists (select 1 from campaigns.campaign_review_entries e
                     where e.campaign_id = p_campaign_id and e.state = 'open');

  -- (4) each field in the order of its code; an immediate one checked first (CA7)
  for v_key in select k from pg_catalog.jsonb_object_keys(p_changes) k order by k loop
    v_regime := campaigns.campaign_field_regime(v_key);
    if v_regime = 'immediate' then
      perform campaigns.check_immediate_change(p_campaign_id, v_key, p_changes -> v_key);
    end if;
    v_old := campaigns.campaign_field_value(p_campaign_id, v_key);
    perform campaigns.apply_campaign_field(p_campaign_id, v_key, p_changes -> v_key);
    v_new := campaigns.campaign_field_value(p_campaign_id, v_key);
    if v_new is distinct from v_old then
      if v_regime = 'immediate' then
        v_imm := v_imm || v_key;
      else
        -- the version under review is the one examined (cas limite 977)
        if v_open then
          raise exception 'revision_pending'
            using errcode = 'object_not_in_prerequisite_state', detail = 'revision_pending';
        end if;
        v_rev := v_rev || v_key;
      end if;
    end if;
  end loop;
  if pg_catalog.cardinality(v_imm) + pg_catalog.cardinality(v_rev) = 0 then
    raise exception 'unchanged' using errcode = 'invalid_parameter_value', detail = 'unchanged';
  end if;

  -- (5) RG7: a revalidation field waits for the revision, without effect for a creator
  if pg_catalog.cardinality(v_rev) > 0 then
    update campaigns.campaigns c
       set pending_revision_fields = array(select distinct f
                                             from unnest(c.pending_revision_fields || v_rev) f
                                            order by f)
     where c.id = p_campaign_id
    returning c.pending_revision_fields into v_pending;
  end if;

  -- (6) 04:603: the register, one line per regime; last
  if pg_catalog.cardinality(v_imm) > 0 then
    perform audit.append('campaign.updated', 'campaign', p_campaign_id,
                         pg_catalog.jsonb_build_object('regime', 'immediate',
                                                       'fields', pg_catalog.to_jsonb(v_imm),
                                                       'actor', 'brand'));
  end if;
  if pg_catalog.cardinality(v_rev) > 0 then
    perform audit.append('campaign.updated', 'campaign', p_campaign_id,
                         pg_catalog.jsonb_build_object('regime', 'revalidation',
                                                       'fields', pg_catalog.to_jsonb(v_rev),
                                                       'actor', 'brand'));
  end if;
  return query select v_imm, v_rev, v_pending;
end
$$;

comment on function campaigns.save_published_campaign(uuid, jsonb) is
  '09 RG7, CA6, CA7; l4k/modele.md §2 (0452): the brand writes its published or paused campaign. p_changes: '
  'a non-empty object {field code of correct_campaign_field: value} (22023 value, field_code). Immediate '
  'fields applied after check_immediate_change (55000 deadline_brought_forward, deadline_after_schedule, '
  'cap_lowered); revalidation fields written on the row and added to pending_revision_fields, without '
  'effect for a creator (the snapshot stays), 55000 revision_pending while a revision is open; nothing '
  'changed 22023 unchanged. campaign.updated {regime immediate | revalidation, fields, actor brand}, one '
  'line per regime. Returns (immediate_fields, revalidation_fields, pending_revision_fields). 42501 '
  'forbidden; 55000 campaign_not_editable (DETAIL the state). SECURITY DEFINER owned by '
  'influx_campaign_definer; EXECUTE for influx_advertiser only.';

revoke all on function campaigns.save_published_campaign(uuid, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function campaigns.save_published_campaign(uuid, jsonb) to influx_advertiser;

-- 5.2 The submission door, recreated from 0339 at the same signature: from published or paused, the
-- revision sent (modele §2); every other line as in 0339
create or replace function campaigns.submit_own_campaign(
  p_campaign_id         uuid,
  p_declaration_locale  text default null
)
returns table (
  status        text,
  submitted_at  timestamptz,
  changed       boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- the account comes from the transaction context (03 P2), never a parameter
  v_account    uuid := influx.current_account_id();
  v_status     text;
  v_at         timestamptz;
  v_sector     text;
  v_title      text;
  v_starts     date;
  v_ends       date;
  v_pending    text[];
  v_revision   boolean;
  v_profile    text;
  v_missing    text[];
  v_sensitive  boolean;
  v_hash       bytea;
  v_payload    jsonb;
  v_duplicate  uuid;
begin
  -- (1) an active advertiser, his own campaign; an unknown one answers the same (T14)
  if v_account is null
     or influx.current_account_role() is distinct from 'advertiser'
     or not exists (select 1 from identity.accounts a
                     where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- (2) the row lock serialises two submissions (double click, second tab) and the brand's writes
  -- (the freeze reads the campaign FOR SHARE): the second one reads what the first one committed.
  -- A withdrawn campaign is unknown (D99, 0339)
  select c.status::text, c.submitted_at, c.sector_code, c.title, c.starts_on, c.ends_on,
         c.pending_revision_fields
    into v_status, v_at, v_sector, v_title, v_starts, v_ends, v_pending
    from campaigns.campaigns c
   where c.id = p_campaign_id and c.advertiser_account_id = v_account
     and c.withdrawn_at is null
     for update of c;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- submitted again while waiting: nothing written
  if v_status = 'pending_review' then
    return query select v_status, v_at, false;
    return;
  end if;
  -- l4k/modele.md §2: a published or paused campaign sends its revision, its state kept; already sent:
  -- nothing written
  v_revision := v_status in ('published', 'paused');
  if v_revision then
    select e.created_at into v_at
      from campaigns.campaign_review_entries e
     where e.campaign_id = p_campaign_id and e.state = 'open';
    if found then
      return query select v_status, v_at, false;
      return;
    end if;
    if pg_catalog.cardinality(v_pending) = 0 then
      raise exception 'nothing_to_submit'
        using errcode = 'object_not_in_prerequisite_state', detail = 'nothing_to_submit';
    end if;
  -- RG5: closed is left by INFLUX only
  elsif v_status not in ('draft', 'rejected') then
    raise exception 'campaign_not_submittable'
      using errcode = 'object_not_in_prerequisite_state', detail = v_status;
  end if;

  -- (3) CA2: the brand profile is published
  select p.status::text into v_profile
    from profiles.advertiser_profiles p
   where p.account_id = v_account;
  if v_profile is distinct from 'published' then
    raise exception 'profile_not_published'
      using errcode = 'object_not_in_prerequisite_state', detail = 'profile_not_published';
  end if;

  -- (4) RG4, CA3: every missing field named, in the order of the form
  v_missing := campaigns.campaign_missing_required_fields(campaigns.campaign_input(p_campaign_id));
  if pg_catalog.cardinality(v_missing) > 0 then
    raise exception 'required_fields_missing'
      using errcode = 'check_violation', detail = pg_catalog.array_to_string(v_missing, ',');
  end if;

  -- (5) RG84, RG85: a sensitive sector, read by join, asks the declaration ticked in fr or en; the
  -- hash of the exact text shown is kept with its locale, its author and its instant
  select s.is_sensitive into v_sensitive
    from reference.sectors s
   where s.code = v_sector;
  v_sensitive := coalesce(v_sensitive, false);
  if v_sensitive then
    select t.body_sha256 into v_hash
      from campaigns.authorization_declaration_texts t
     where t.locale = p_declaration_locale;
    if v_hash is null then
      raise exception 'authorizations_declaration'
        using errcode = 'check_violation', detail = 'authorizations_declaration';
    end if;
  end if;

  if v_revision then
    -- (6 bis) the declaration renewed, the state kept; the revision entry of queue 7, its fields
    update campaigns.campaigns c
       set authorizations_declared_at = case when v_sensitive then pg_catalog.now() end,
           authorizations_declared_by_account_id = case when v_sensitive then v_account end,
           authorizations_declaration_locale = case when v_sensitive then p_declaration_locale end,
           authorizations_declaration_hash = v_hash
     where c.id = p_campaign_id;
    insert into campaigns.campaign_review_entries
      (campaign_id, advertiser_account_id, kind, revised_fields)
    values (p_campaign_id, v_account, 'revision', v_pending)
    returning created_at into v_at;
    v_payload := pg_catalog.jsonb_build_object('from_status', v_status, 'kind', 'revision',
                                               'fields', pg_catalog.to_jsonb(v_pending));
    if v_sensitive then
      v_payload := v_payload || pg_catalog.jsonb_build_object(
                     'declaration_locale', p_declaration_locale,
                     'declaration_hash', pg_catalog.encode(v_hash, 'hex'));
    end if;
    perform audit.append('campaign.submitted', 'campaign', p_campaign_id, v_payload);
    return query select v_status, v_at, true;
    return;
  end if;

  -- (6) RG15, CA10: the brand's advisory lock, then its published and paused campaigns counted
  -- (55000 live_campaign_cap, DETAIL the campaigns to close)
  perform campaigns.assert_live_campaign_cap(v_account);

  -- (7) RG95, CA62: the last published or paused campaign of the brand with the same normalized
  -- title and an overlapping period; an alert carried by the entry, never a refusal
  select c.id into v_duplicate
    from campaigns.campaigns c
   where c.advertiser_account_id = v_account
     and c.id <> p_campaign_id
     and c.status in ('published', 'paused')
     and campaigns.normalized_title(c.title) = campaigns.normalized_title(v_title)
     and c.starts_on <= v_ends
     and c.ends_on >= v_starts
   order by c.submitted_at desc nulls last, c.id desc
   limit 1;

  -- (8) the state, the instant and the declaration (emptied for a sector that is not sensitive)
  update campaigns.campaigns c
     set status = 'pending_review',
         submitted_at = pg_catalog.now(),
         authorizations_declared_at = case when v_sensitive then pg_catalog.now() end,
         authorizations_declared_by_account_id = case when v_sensitive then v_account end,
         authorizations_declaration_locale = case when v_sensitive then p_declaration_locale end,
         authorizations_declaration_hash = v_hash
   where c.id = p_campaign_id
  returning c.submitted_at into v_at;

  -- (9) queue 7: a new open entry (a rejected campaign submitted again gets a new one); its
  -- deadlines are frozen by its trigger (1 business day, 2 in enhanced review)
  insert into campaigns.campaign_review_entries
    (campaign_id, advertiser_account_id, duplicate_of_campaign_id)
  values (p_campaign_id, v_account, v_duplicate);

  v_payload := pg_catalog.jsonb_build_object('from_status', v_status);
  if v_sensitive then
    v_payload := v_payload || pg_catalog.jsonb_build_object(
                   'declaration_locale', p_declaration_locale,
                   'declaration_hash', pg_catalog.encode(v_hash, 'hex'));
  end if;
  -- The register, in the transaction of the fact; last: the chain lock is held until COMMIT
  -- (04 §7.2).
  perform audit.append('campaign.submitted', 'campaign', p_campaign_id, v_payload);
  return query select 'pending_review'::text, v_at, true;
end
$$;

comment on function campaigns.submit_own_campaign(uuid, text) is
  '09 RG4, RG5, RG7, RG15, RG84, RG85, RG95, CA2, CA3, CA10, CA62 (0305, recreated by 0307, 0339 and 0452 at '
  'the same signature): the brand submits its draft or rejected campaign, never a withdrawn one '
  '(D99: unknown). The refusals of 0305 (42501 forbidden, 55000 campaign_not_submittable, '
  'profile_not_published, 23514 required_fields_missing, authorizations_declaration), then 55000 '
  'live_campaign_cap (DETAIL the campaigns to close) under the brand''s advisory lock; in ONE '
  'transaction, the declaration, pending_review, submitted_at, a new open entry of queue 7 '
  '(duplicate_of_campaign_id, RG95) and campaign.submitted. Already pending_review: nothing written, '
  'changed false. A published or paused campaign (l4k/modele.md §2): its revision sent, the state kept '
  '(RG4, RG85 checked again; 55000 nothing_to_submit without pending field); an open entry of kind '
  'revision with revised_fields; campaign.submitted {from_status, kind revision, fields}; returns (the '
  'state, the instant of the entry, true), or (the state, the instant of the open entry, false) when one '
  'is open. SECURITY DEFINER owned by influx_campaign_definer; EXECUTE for influx_advertiser only.';

reset role;
revoke create on schema campaigns from influx_campaign_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_definer', current_user);
end
$$;

-- 7. Q12 (modele §3), as influx_intro_owner --------------------------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

-- 7.1 recreated from 0406: the kind campaign_revised, caused by campaign.updated, its key carrying the
-- event (EC-L4K-01-7); every other line as in 0406
create or replace function matching.queue_introduction_email(
  p_introduction_id      uuid,
  p_email_kind           matching.introduction_email_kind,
  p_recipient_account_id uuid,
  p_event_id             uuid,
  p_reminder_stage       smallint default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_advertiser  uuid;
  v_creator     uuid;
  v_owner       uuid;
  v_revealed    timestamptz;
  v_side        text;
  v_event_type  text;
  v_locale      char(2);
  v_outbox_id   bigint;
  v_id          uuid := pg_catalog.gen_random_uuid();
begin
  if p_introduction_id is null or p_email_kind is null or p_recipient_account_id is null
     or p_event_id is null then
    raise exception 'introduction_email_arguments'
      using errcode = 'null_value_not_allowed', detail = 'introduction_email_arguments';
  end if;

  select i.advertiser_account_id, i.creator_account_id, i.owner_agent_id, i.identity_revealed_at
    into v_advertiser, v_creator, v_owner, v_revealed
    from matching.introductions i
   where i.id = p_introduction_id;
  if not found then
    raise exception 'introduction_not_found'
      using errcode = 'no_data_found', detail = 'introduction_not_found';
  end if;

  -- EC-L4A-06-4: the side is read, never received
  v_side := case
              when p_email_kind = 'agent_instruction' then
                case when p_recipient_account_id = v_owner then 'agent' end
              when p_recipient_account_id = v_advertiser then 'advertiser'
              when p_recipient_account_id = v_creator then 'creator'
            end;
  if v_side is null then
    raise exception 'introduction_email_recipient'
      using errcode = 'check_violation', detail = 'introduction_email_recipient';
  end if;

  -- D45, RG74: nothing tells of a reveal that has not happened
  if p_email_kind in ('reveal_confirmation', 'agent_instruction') and v_revealed is null then
    raise exception 'introduction_not_revealed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_not_revealed';
  end if;

  -- EC-L4A-06-2: the code of the act that causes the e-mail (modele §10)
  v_event_type := case p_email_kind::text
                    when 'invitation'          then 'introduction.approved'
                    when 'reminder'            then 'introduction.reminder_sent'
                    when 'reveal_confirmation' then 'introduction.identity_revealed'
                    when 'agent_instruction'   then 'introduction.identity_revealed'
                    when 'decline_neutral'     then 'introduction.party_declined'
                    when 'expiry_neutral'      then 'introduction.expired'
                    when 'rejection_motivated' then 'introduction.rejected'
                    when 'campaign_revised'    then 'campaign.updated'
                  end;

  -- 13 RG119: the recipient's language (EC-L4A-06-5)
  select a.preferred_language into v_locale
    from identity.accounts a
   where a.id = p_recipient_account_id;
  if v_locale is null then
    raise exception 'introduction_email_recipient'
      using errcode = 'check_violation', detail = 'introduction_email_recipient';
  end if;

  -- 05 RG73, RG74, RG76: the queue line, identifiers and codes only; a replay of the key is refused
  -- by outbox_events_idempotency_idx (EC-L4A-06-6)
  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
  values (p_event_id, v_event_type, 'brevo_transactional',
          'account:' || p_recipient_account_id::text, 100,
          pg_catalog.jsonb_build_object('event_id', p_event_id,
                                        'introduction_id', p_introduction_id,
                                        'account_id', p_recipient_account_id,
                                        'email_code', 'introduction.' || p_email_kind::text,
                                        'locale', v_locale::text),
          'introduction.email:' || p_introduction_id::text || ':' || p_email_kind::text || ':'
            || p_recipient_account_id::text
            || coalesce(':' || p_reminder_stage::text, '')
            || case when p_email_kind::text = 'campaign_revised' then ':' || p_event_id::text
                    else '' end)
  returning id into v_outbox_id;

  insert into matching.introduction_emails
    (id, introduction_id, recipient_account_id, recipient_side, email_kind, reminder_stage, locale,
     outbox_event_id)
  values (v_id, p_introduction_id, p_recipient_account_id, v_side, p_email_kind, p_reminder_stage,
          v_locale, v_outbox_id);

  return v_id;
end
$$;

comment on function matching.queue_introduction_email(uuid, matching.introduction_email_kind, uuid,
                                                       uuid, smallint) is
  '0406 (modele §10; 05 RG73, RG74, RG76; 13 RG111), 0452 (l4k/modele.md §3): writes TOGETHER the journal '
  'line (queued) and the queue line to brevo_transactional: event_type = the code of the causing act, '
  'derived from the kind (campaign_revised: campaign.updated); subject_key account:<recipient>; payload '
  '{event_id, introduction_id, account_id, email_code = introduction.<kind>, locale}: never an address, a '
  'name, a text nor a reason; key introduction.email:<introduction>:<kind>:<recipient>[:<stage>][:<event> '
  'for campaign_revised], a replay refused (23505). The side and the language are read. 23514 '
  'introduction_email_recipient, 55000 introduction_not_revealed, P0002 introduction_not_found. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_privacy_definer: called by '
  'the doors of its owner.';

-- 7.2 Q12: the creators of a non-closed application on the campaign, told without any text of it
create or replace function matching.queue_campaign_revised_emails(p_campaign_id uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row    record;
  v_count  integer := 0;
begin
  for v_row in
    select i.id, i.creator_account_id
      from matching.introductions i
      join identity.accounts a on a.id = i.creator_account_id and a.status = 'active'
     where i.campaign_id = p_campaign_id
       and i.status in ('pending_review', 'in_review', 'approved')
       and exists (select 1 from matching.interest_submissions s
                    where s.introduction_id = i.id
                      and s.kind = 'creator_application'
                      and s.submitted_by_account_id = i.creator_account_id)
     order by i.id
  loop
    perform matching.queue_introduction_email(v_row.id, 'campaign_revised', v_row.creator_account_id,
                                              pg_catalog.gen_random_uuid());
    v_count := v_count + 1;
  end loop;
  return v_count;
end
$$;

comment on function matching.queue_campaign_revised_emails(uuid) is
  '09 Q12, l4k/modele.md §3 (0452): at the publication of a revision whose payload changed for a creator, '
  'one e-mail campaign_revised (queue_introduction_email, the recipient''s language) to the creator of each '
  'non-closed application (introduction pending_review, in_review or approved, with its creator_application '
  'submission) of an active account; ids and codes only, never a text, a field nor an amount. Returns the '
  'count. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_campaign_review_definer alone (publish_campaign_review_entry).';

revoke all on function matching.queue_campaign_revised_emails(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.queue_campaign_revised_emails(uuid) to influx_campaign_review_definer;

reset role;
revoke create on schema matching from influx_intro_owner;
-- the publication of a revision reaches the door above through the schema (USAGE only)
grant usage on schema matching to influx_campaign_review_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 8. The creator (modele §2: no creator read uses a revalidation column of the row) ----------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_feed_definer', current_user);
end
$$;
grant create on schema search to influx_campaign_feed_definer;
grant create on schema campaigns to influx_campaign_feed_definer;
set role influx_campaign_feed_definer;

-- 8.1 the single helper: the snapshot served, its two immediate fields read on the row (RG7)
create or replace function campaigns.served_creator_view(p_payload jsonb, p_campaign_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((select p_payload || pg_catalog.jsonb_build_object(
                                         'applicationsCloseOn', c.applications_close_on,
                                         'creatorsWanted', c.creators_wanted)
                     from campaigns.campaigns c
                    where c.id = p_campaign_id), p_payload)
$$;

comment on function campaigns.served_creator_view(jsonb, uuid) is
  'l4k/modele.md §2 (0452): the campaign a creator reads, the stored snapshot p_payload (never rewritten) '
  'with applicationsCloseOn and creatorsWanted, the two immediate fields of RG7 a creator sees, read on the '
  'row. SECURITY INVOKER owned by influx_campaign_feed_definer, executed by its owner only.';
revoke all on function campaigns.served_creator_view(jsonb, uuid)
  from public, anon, authenticated, service_role;

-- 8.2 THE predicate (0419), recreated at the same signature: the end of the period and the sector read in
-- the snapshot served, never on the row (a revalidation pending is invisible, cas limite 940)
create or replace function search.visible_campaigns(p_creator_account_id uuid)
returns table (
  campaign_id            uuid,
  advertiser_account_id  uuid,
  snapshot_id            uuid,
  first_published_at     timestamptz,
  applications_close_on  date,
  applications_closed    boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.advertiser_account_id, c.current_snapshot_id, c.first_published_at,
         c.applications_close_on,
         -- RG26: past its date; RG65 (l4b/modele.md §5): at its cap, its own or P3 (EC-L4B-02-5)
         c.applications_close_on < d.today
           or coalesce(c.active_applications_count
                         >= coalesce(c.max_applications::integer, d.campaign_max), false)
    from campaigns.campaigns c
    -- RG100: the version served
    join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
    -- RG11, RG14 point 2, CA2: the brand profile published, its account active
    join profiles.advertiser_profiles p
      on p.account_id = c.advertiser_account_id and p.status = 'published'
    join identity.accounts a
      on a.id = c.advertiser_account_id and a.status = 'active'
    cross join (select pg_catalog.timezone('UTC', pg_catalog.now())::date as today,
                       (select (o.value)::integer
                          from backoffice.operational_settings o
                         where o.key = 'campaign_feed_closed_days') as closed_days,
                       (select (o.value)::integer
                          from backoffice.operational_settings o
                         where o.key = 'application_max_active_per_campaign') as campaign_max) d
   -- RG14 point 1, RG100: published by INFLUX, its snapshot served; never paused (RG8)
   where c.status = 'published'
     -- RG14 point 4: the period not over (the UTC day), as served (0452)
     and (s.payload ->> 'endsOn')::date >= d.today
     -- RG14 point 3, RG26, CA9: open, or greyed for campaign_feed_closed_days, absent beyond
     and c.applications_close_on >= d.today - d.closed_days
     -- RG42, CA8: a sector the creator refuses, silently, as served (0452)
     and not exists (select 1 from profiles.creator_refused_sectors r
                       where r.account_id = p_creator_account_id
                         and r.sector_code = s.payload ->> 'productSector')
     -- 10 RG28, RG29, 0317: an active block of the pair, whoever posed it, silently
     and not exists (select 1 from matching.party_blocks b
                       where b.advertiser_account_id = c.advertiser_account_id
                         and b.creator_account_id = p_creator_account_id
                         and b.lifted_at is null)
$$;

comment on function search.visible_campaigns(uuid) is
  'l3d/modele.md §2 (0314, 0317), l4b/modele.md §5 (0419), l4k/modele.md §2 (0452), THE predicate of the '
  'doors: the campaigns the creator p_creator_account_id may see: published with a current snapshot (never '
  'paused, RG8), brand profile published, brand account active (RG11, RG14, CA2), the endsOn of the '
  'snapshot >= the UTC day, a sector of the snapshot the creator does not refuse (RG42, CA8), no active '
  'block of the pair (10 RG28, RG29), applications_close_on of the row (immediate, RG7) >= the UTC day or '
  'within campaign_feed_closed_days before it. applications_closed (greyed: no button, no record, RG26, '
  'CA9): past applications_close_on, or active_applications_count >= coalesce(max_applications, '
  'application_max_active_per_campaign) (RG65, EC-L4B-A-1). No revalidation column of the row is read. '
  'SECURITY INVOKER owned by influx_campaign_feed_definer, executed by its owner only.';

-- 8.3 The record (0419) and the feed (0425), recreated at the same signatures: the campaign served is the
-- snapshot with its two immediate fields of the row (served_creator_view); every other line as before
create or replace function search.read_open_campaign(p_campaign_id uuid)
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
  v_record   jsonb;
begin
  v_caller := search.require_campaign_reader();
  if p_campaign_id is null then
    raise exception 'invalid_parameter'
      using errcode = 'invalid_parameter_value', detail = 'campaign';
  end if;

  select b.retry_after_seconds, b.journal_refusal into v_retry, v_journal
    from search.campaign_read_retry_after(v_caller) b;
  if v_retry is not null then
    if v_journal then
      insert into search.creator_campaign_reads (creator_account_id, kind, campaign_id, outcome)
      values (v_caller, 'record', p_campaign_id, 'rate_limited');
    end if;
    return pg_catalog.jsonb_build_object('outcome', 'rate_limited', 'retryAfterSeconds', v_retry);
  end if;

  -- an OPEN campaign (modele §2): a greyed one has no record (RG26, CA9, RG65)
  select pg_catalog.jsonb_build_object(
           'outcome',     'served',
           'id',          v.campaign_id,
           'publishedOn', pg_catalog.timezone('UTC', v.first_published_at)::date,
           'campaign',    campaigns.served_creator_view(s.payload, v.campaign_id),
           'brand',       b.brand)
    into v_record
    from search.visible_campaigns(v_caller) v
    join campaigns.campaign_published_snapshots s on s.id = v.snapshot_id
    cross join lateral (select search.brand_public_row(v.advertiser_account_id) as brand) b
   where v.campaign_id = p_campaign_id
     and not v.applications_closed
     and b.brand is not null;

  -- l4b/modele.md §5 (RG8, RG65): its sole applicant (application in queue, approved or open) reads
  -- it published or paused, outside the open door, read only; never across an active block of the
  -- pair, never of a brand unpublished or not active (EC-L4B-02-3)
  if v_record is null then
    select pg_catalog.jsonb_build_object(
             'outcome',            'served',
             'id',                 c.id,
             'publishedOn',        pg_catalog.timezone('UTC', c.first_published_at)::date,
             'campaign',           campaigns.served_creator_view(s.payload, c.id),
             'brand',              b.brand,
             'applicationsClosed', true,
             'paused',             c.status = 'paused')
      into v_record
      from campaigns.campaigns c
      join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
      join profiles.advertiser_profiles p
        on p.account_id = c.advertiser_account_id and p.status = 'published'
      join identity.accounts a
        on a.id = c.advertiser_account_id and a.status = 'active'
      cross join lateral (select search.brand_public_row(c.advertiser_account_id) as brand) b
     where c.id = p_campaign_id
       and c.status in ('published', 'paused')
       and c.id in (select x.id from matching.own_application_campaign_ids() as x (id))
       and not exists (select 1 from matching.party_blocks k
                        where k.advertiser_account_id = c.advertiser_account_id
                          and k.creator_account_id = v_caller
                          and k.lifted_at is null)
       and b.brand is not null;
  end if;

  -- RG24, RG100, T14: unknown, greyed, paused, closed, draft, to review, refused, of a brand
  -- suspended or unpublished, of a refused sector, outside its applicant: one answer, journaled
  if v_record is null then
    insert into search.creator_campaign_reads (creator_account_id, kind, campaign_id, outcome)
    values (v_caller, 'record', p_campaign_id, 'refused');
    return pg_catalog.jsonb_build_object('outcome', 'refused');
  end if;

  -- RG22: the account, the campaign, the instant; never served nor notified to the brand (RG101)
  insert into search.creator_campaign_reads (creator_account_id, kind, campaign_id, outcome)
  values (v_caller, 'record', p_campaign_id, 'served');
  return v_record;
end
$$;

comment on function search.read_open_campaign(uuid) is
  '11 RG16, RG22, RG24, 09 RG100, RG101, 18 T14 (0314, l3d/modele.md §2, §3; 0315; 0419, '
  'l4b/modele.md §5, RG8, RG65): the record of the campaign p_campaign_id for the calling creator '
  '(42501 otherwise, nothing journaled; 22023 for a NULL id). Under the bucket: {outcome: '
  'rate_limited, retryAfterSeconds}, its line written once per account in the window that refuses '
  '(L3DS-1); an open campaign of search.visible_campaigns: {outcome: served, id, publishedOn, '
  'campaign (the current snapshot whole), brand (search.brand_public_row, never null)}; outside it, '
  'to its sole applicant (matching.own_application_campaign_ids) a campaign published or paused, no '
  'active block of the pair, its brand published and active: the same plus applicationsClosed (true) '
  'and paused; any other campaign, known or not: {outcome: refused}, one body. Every other outcome '
  'writes its line of search.creator_campaign_reads (kind record, the id asked). SECURITY DEFINER '
  'owned by influx_campaign_feed_definer, empty search_path; EXECUTE for influx_creator only.';

create or replace function search.read_open_campaigns(
  p_sort     text,
  p_page     integer,
  p_filters  jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller     uuid;
  v_request    text := left(nullif(pg_catalog.current_setting('influx.request_id', true), ''), 100);
  v_page_size  integer;
  v_max_pages  integer;
  v_retry      integer;
  v_journal    boolean;
  v_total      integer;
  v_items      jsonb;
  v_key        text;
  v_value      jsonb;
  v_codes      text[];
  v_topics     text[];
  v_networks   text[];
  v_formats    text[];
  v_countries  text[];
  v_kinds      text[];
  v_can_apply  boolean := false;
  v_product    boolean := false;
  v_filters    jsonb;
begin
  v_caller := search.require_campaign_reader();
  -- EC-L3D-02-4: the domain of the contract, refused before anything is written
  if p_sort is null or p_sort not in ('recent', 'deadline') then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'sort';
  end if;
  if p_page is null or p_page not between 1 and 50 then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'page';
  end if;

  -- D129, RG7, RG27: the closed entry of the filters, refused before anything is written; an
  -- unknown key or a value of another shape names `filters`, a refused criterion names its key
  if p_filters is null or pg_catalog.jsonb_typeof(p_filters) is distinct from 'object'
     or pg_catalog.pg_column_size(p_filters) > 2000 then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'filters';
  end if;
  for v_key, v_value in select e.key, e.value from pg_catalog.jsonb_each(p_filters) e loop
    if v_key not in ('topics', 'networks', 'formats', 'audienceCountries', 'remunerationKinds',
                     'canApply', 'productSent') then
      raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'filters';
    end if;
    if v_key in ('canApply', 'productSent') then
      -- C7 and « Produit envoyé »: a boolean, false is no criterion (EC-D129-DB-1)
      if pg_catalog.jsonb_typeof(v_value) is distinct from 'boolean' then
        raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = v_key;
      end if;
      if v_key = 'canApply' then
        v_can_apply := v_value = 'true'::jsonb;
      else
        v_product := v_value = 'true'::jsonb;
      end if;
      continue;
    end if;
    -- C1 to C4, C6: 1 to 20 strings, without duplicate (OR inside the criterion, RG29)
    if pg_catalog.jsonb_typeof(v_value) is distinct from 'array'
       or pg_catalog.jsonb_array_length(v_value) not between 1 and 20
       or exists (select 1 from pg_catalog.jsonb_array_elements(v_value) x
                   where pg_catalog.jsonb_typeof(x) is distinct from 'string')
       or (select count(distinct x) from pg_catalog.jsonb_array_elements_text(v_value) x)
          <> pg_catalog.jsonb_array_length(v_value) then
      raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = v_key;
    end if;
    select pg_catalog.array_agg(x order by x) into v_codes
      from pg_catalog.jsonb_array_elements_text(v_value) x;
    -- every code known of its referential (EC-D129-DB-2): an unknown one is refused, never ignored
    if (v_key = 'topics'
          and exists (select 1 from pg_catalog.unnest(v_codes) c
                       where not exists (select 1 from reference.topics t where t.code::text = c)))
       or (v_key = 'networks'
          and exists (select 1 from pg_catalog.unnest(v_codes) c
                       where not exists (select 1 from reference.networks n where n.code::text = c)))
       or (v_key = 'formats'
          and exists (select 1 from pg_catalog.unnest(v_codes) c
                       where not exists (select 1 from reference.formats f where f.code::text = c)))
       or (v_key = 'audienceCountries'
          and exists (select 1 from pg_catalog.unnest(v_codes) c
                       where not exists (select 1 from reference.countries k
                                          where k.code::text = c)))
       or (v_key = 'remunerationKinds'
          and exists (select 1 from pg_catalog.unnest(v_codes) c
                       where not (c = any (pg_catalog.enum_range(
                                             null::campaigns.remuneration_kind)::text[])))) then
      raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = v_key;
    end if;
    case v_key
      when 'topics' then v_topics := v_codes;
      when 'networks' then v_networks := v_codes;
      when 'formats' then v_formats := v_codes;
      when 'audienceCountries' then v_countries := v_codes;
      else v_kinds := v_codes;
    end case;
  end loop;
  -- EC-D129-DB-6: the normalised filters of the journal
  v_filters := pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
                 'topics',            pg_catalog.to_jsonb(v_topics),
                 'networks',          pg_catalog.to_jsonb(v_networks),
                 'formats',           pg_catalog.to_jsonb(v_formats),
                 'audienceCountries', pg_catalog.to_jsonb(v_countries),
                 'remunerationKinds', pg_catalog.to_jsonb(v_kinds),
                 'canApply',          case when v_can_apply then true end,
                 'productSent',       case when v_product then true end));

  select (s.value)::integer into v_page_size
    from backoffice.operational_settings s
   where s.key = 'campaign_feed_page_size';
  select (s.value)::integer into v_max_pages
    from backoffice.operational_settings s
   where s.key = 'campaign_feed_max_pages';
  if v_page_size is null or v_max_pages is null then
    raise exception 'campaign_feed_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_feed_settings';
  end if;

  -- CA18, T15.5: the bucket full, nothing served, the refusal journaled with the account once in the
  -- window that refuses (L3DS-1); never a line of search.search_queries (filters {} there, 0316)
  select b.retry_after_seconds, b.journal_refusal into v_retry, v_journal
    from search.campaign_read_retry_after(v_caller) b;
  if v_retry is not null then
    if v_journal then
      insert into search.creator_campaign_reads
        (creator_account_id, kind, feed_sort, feed_page, outcome)
      values (v_caller, 'feed', p_sort, p_page, 'rate_limited');
    end if;
    return pg_catalog.jsonb_build_object('outcome', 'rate_limited', 'retryAfterSeconds', v_retry);
  end if;

  -- RG21, CA18: the cap of pages, held by the base, journaled in both journals (RG32)
  if p_page > v_max_pages then
    insert into search.creator_campaign_reads
      (creator_account_id, kind, feed_sort, feed_page, outcome)
    values (v_caller, 'feed', p_sort, p_page, 'page_cap');
    insert into search.search_queries
      (account_id, actor_role, view_mode, outcome, filters, sort_code, result_count, page_reached,
       request_id)
    values (v_caller, 'creator', 'creator_campaign_feed', 'page_cap', v_filters, p_sort, 0, p_page,
            v_request);
    return pg_catalog.jsonb_build_object('outcome', 'page_cap', 'maxPages', v_max_pages);
  end if;

  -- RG29, RG30: the visible campaigns (THE predicate, unchanged) filtered on the snapshot the card
  -- shows; RG35: the count of the filtered set before the list, greyed included; RG33, CA15 to CA17:
  -- two sorts, the identifier last (stable from page to page); the rank, not a cursor (modele §4)
  with filtered as (
    select v.campaign_id, v.advertiser_account_id, v.first_published_at, v.applications_close_on,
           v.applications_closed, s.payload
      from search.visible_campaigns(v_caller) v
      join campaigns.campaign_published_snapshots s on s.id = v.snapshot_id
     where (v_topics is null or (s.payload -> 'audienceTopics') ?| v_topics)
       and (v_networks is null
            or exists (select 1 from pg_catalog.jsonb_array_elements(s.payload -> 'deliverables') d
                        where (d ->> 'networkCode') = any (v_networks)))
       and (v_formats is null
            or exists (select 1 from pg_catalog.jsonb_array_elements(s.payload -> 'deliverables') d
                        where (d ->> 'formatCode') = any (v_formats)))
       and (v_countries is null or (s.payload -> 'audienceCountries') ?| v_countries)
       and (v_kinds is null or (s.payload ->> 'remunerationKind') = any (v_kinds))
       -- « Produit envoyé » (EC-D129-DB-1): the product sent, whatever the nature
       and (not v_product or (s.payload -> 'productIsSent') = 'true'::jsonb)
       -- C7 (EC-D129-DB-4): open to applications, and none of the caller's active
       and (not v_can_apply
            or (not v.applications_closed
                and not exists (select 1
                                  from matching.own_application_campaign_ids() as a (id)
                                 where a.id = v.campaign_id)))
  ), ranked as (
    select f.*,
           pg_catalog.row_number() over (
             order by case when p_sort = 'deadline' then f.applications_closed end,
                      case when p_sort = 'deadline' then f.applications_close_on end nulls last,
                      case when p_sort = 'recent' then f.first_published_at end desc,
                      f.campaign_id) as rank
      from filtered f
  )
  select (select count(*) from ranked)::integer,
         coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                            'id',                 r.campaign_id,
                            'publishedOn',
                              pg_catalog.timezone('UTC', r.first_published_at)::date,
                            'applicationsClosed', r.applications_closed,
                            'campaign',           campaigns.served_creator_view(r.payload, r.campaign_id),
                            'brand',              search.brand_public_row(r.advertiser_account_id))
                          order by r.rank)
                     from ranked r
                    where r.rank > (p_page - 1) * v_page_size
                      and r.rank <= p_page * v_page_size), '[]'::jsonb)
    into v_total, v_items;

  insert into search.creator_campaign_reads
    (creator_account_id, kind, feed_sort, feed_page, outcome)
  values (v_caller, 'feed', p_sort, p_page, 'served');
  -- RG32: the filters and their result, in the journal of searches
  insert into search.search_queries
    (account_id, actor_role, view_mode, outcome, filters, sort_code, result_count, page_reached,
     request_id)
  values (v_caller, 'creator', 'creator_campaign_feed', 'served', v_filters, p_sort, v_total, p_page,
          v_request);

  return pg_catalog.jsonb_build_object(
    'outcome',    'served',
    'total',      v_total,
    'page',       p_page,
    -- D129 « Page n sur N » (EC-D129-DB-5)
    'pageCount',  greatest(1, least(v_max_pages, ceil(v_total::numeric / v_page_size)))::integer,
    'nextPage',   case when v_total > p_page * v_page_size and p_page < v_max_pages
                       then p_page + 1 end,
    'capReached', p_page = v_max_pages and v_total > p_page * v_page_size,
    'items',      v_items);
end
$$;

comment on function search.read_open_campaigns(text, integer, jsonb) is
  '11 RG21, RG27, RG29, RG32, RG33, RG35, RG36, CA11 to CA18 (0314, l3d/modele.md §3, §4; 0315; '
  '0425, D129): a page of the feed of the open campaigns of the calling creator '
  '(search.require_campaign_reader: 42501 otherwise, nothing journaled). p_sort recent '
  '(first_published_at desc, id) or deadline (open first, applications_close_on asc nulls last, id), '
  'p_page 1 to 50 (22023 otherwise, DETAIL sort or page, nothing journaled). p_filters (default {}), '
  'an object of 2 000 bytes at most whose keys are among topics, networks, formats, '
  'audienceCountries (1 to 20 codes, without duplicate, of reference.topics, networks, formats, '
  'countries), remunerationKinds (of campaigns.remuneration_kind), canApply and productSent (booleans, false '
  'is no criterion): an unknown '
  'key or another shape 22023 DETAIL filters, a refused criterion 22023 DETAIL its key, nothing '
  'journaled. AND between criteria, OR inside one, on the current snapshot: audienceTopics, the '
  'networkCode or formatCode of a deliverable, audienceCountries, remunerationKind; canApply true '
  'keeps the campaigns not greyed and without an active application of the caller; productSent '
  'true those whose snapshot has productIsSent true. Under the bucket '
  'of the account (search.campaign_read_retry_after): {outcome: rate_limited, retryAfterSeconds}, its '
  'line of search.creator_campaign_reads written once per account in the window that refuses '
  '(L3DS-1); beyond campaign_feed_max_pages: {outcome: page_cap, maxPages}; otherwise {outcome: '
  'served, total (the filtered set, greyed included), page, pageCount (greatest(1, least(max pages, '
  'ceil(total / page size)))), nextPage (null at the end or at the cap), capReached, items: [{id, '
  'publishedOn (UTC day of first_published_at), applicationsClosed, campaign (the current snapshot '
  'whole), brand (search.brand_public_row)}]}, campaign_feed_page_size cards. served and page_cap '
  'write their line of search.creator_campaign_reads (kind feed, sort, page) and of '
  'search.search_queries (creator, creator_campaign_feed, the normalised filters, sort, page, exact '
  'count; 0 for page_cap). No amount, range, band nor net (D48, D78). SECURITY DEFINER owned by '
  'influx_campaign_feed_definer, empty search_path; EXECUTE for influx_creator only.';

revoke all on function search.read_open_campaigns(text, integer, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function search.read_open_campaigns(text, integer, jsonb) to influx_creator;

reset role;
revoke create on schema search from influx_campaign_feed_definer;
revoke create on schema campaigns from influx_campaign_feed_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_feed_definer', current_user);
end
$$;

-- 8.4 The automatic closure (0309), recreated: the end of the period as served (modele §2)
do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_maintenance_definer', current_user);
end
$$;
grant create on schema ops to influx_maintenance_definer;
set role influx_maintenance_definer;

create or replace function ops.close_ended_campaigns(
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
  v_days   integer;
  v_today  date := (pg_catalog.timezone('UTC', pg_catalog.now()))::date;
  v_count  integer := 0;
  v_row    record;
  v_event  uuid;
begin
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code::text = 'campaign_closure') then
    raise exception 'no open campaign_closure run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;
  select (s.value)::integer into v_days
    from backoffice.operational_settings s where s.key = 'campaign_auto_close_days';
  if v_days is null then
    raise exception 'campaign parameters missing' using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- RG9: the UTC day reached the endsOn served + campaign_auto_close_days (0452: a revalidation pending
  -- moves nothing); the oldest end first, 500 at most (500: call again); a campaign another transaction
  -- holds waits for the next call
  for v_row in
    select c.id, c.advertiser_account_id
      from campaigns.campaigns c
      join campaigns.campaign_published_snapshots p on p.id = c.current_snapshot_id
     where c.status in ('published', 'paused')
       and (p.payload ->> 'endsOn')::date + v_days <= v_today
     order by (p.payload ->> 'endsOn')::date, c.id
     limit 500
       for update of c skip locked
  loop
    update campaigns.campaigns c set status = 'closed'
     where c.id = v_row.id and c.status in ('published', 'paused');
    if found then
      -- 09 RG93: the brand is told; ids and its code only, key campaign.decision:<campaign>
      v_event := pg_catalog.gen_random_uuid();
      insert into leads.outbox_events
        (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
      values (v_event, 'campaign.decision', 'brevo_transactional',
              'account:' || v_row.advertiser_account_id::text, 100,
              pg_catalog.jsonb_build_object('event_id', v_event,
                                            'account_id', v_row.advertiser_account_id,
                                            'campaign_id', v_row.id,
                                            'email_code', 'closed_automatically'),
              'campaign.decision:' || v_row.id::text);
      -- a system event: the worker's transaction carries no account (03 C(15))
      perform audit.append('campaign.closed', 'campaign', v_row.id,
                           pg_catalog.jsonb_build_object('origin', 'system'));
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end
$$;

comment on function ops.close_ended_campaigns(uuid, smallint) is
  '09 RG9, RG93; modele §5 (0309), l4k/modele.md §2 (0452): inside the open campaign_closure run of the '
  'attempt (55000 otherwise), closes at most 500 published or paused campaigns whose UTC day reached the '
  'endsOn of the current snapshot + campaign_auto_close_days (oldest end first, SKIP LOCKED): closed_at by '
  'the trigger, an open revision withdrawn by its trigger, nothing erased; campaign.decision to '
  'brevo_transactional (email_code closed_automatically, key campaign.decision:<campaign>), campaign.closed '
  '{origin system} without actor. Returns the count (500: call again). SECURITY DEFINER owned by '
  'influx_maintenance_definer; EXECUTE for influx_worker only.';

reset role;
revoke create on schema ops from influx_maintenance_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_maintenance_definer', current_user);
end
$$;

-- 9. End-state assertions --------------------------------------------------------------------------------------

do $$
declare
  c_dynamic constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_fn record;
  r    text;
begin
  for v_fn in
    select f.signature, f.definer, f.grantees, f.expected_owner, p.prosecdef, p.proconfig, p.prosrc,
           pg_catalog.pg_get_userbyid(p.proowner) as owner,
           coalesce((select pg_catalog.string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                                  order by pg_catalog.pg_get_userbyid(a.grantee))
                       from pg_catalog.aclexplode(coalesce(p.proacl,
                                                           pg_catalog.acldefault('f', p.proowner))) a
                      where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '') as actual
      from (values
        ('campaigns.campaign_field_regime(text)', false, 'influx_campaign_definer',
         'influx_campaign_review_definer'),
        ('campaigns.check_immediate_change(uuid,text,jsonb)', false, 'influx_campaign_definer',
         'influx_campaign_review_definer'),
        ('campaigns.apply_campaign_field(uuid,text,jsonb)', false, 'influx_campaign_definer',
         'influx_campaign_review_definer'),
        ('campaigns.campaign_field_value(uuid,text)', false, 'influx_campaign_definer',
         'influx_campaign_review_definer'),
        ('campaigns.json_code_list(jsonb)', false, 'influx_campaign_definer',
         'influx_campaign_review_definer'),
        ('campaigns.correct_campaign_field(uuid,text,jsonb,text,text)', true, 'influx_admin,influx_agent',
         'influx_campaign_review_definer'),
        ('campaigns.publish_campaign_review_entry(uuid,text,uuid,text)', true, 'influx_admin,influx_agent',
         'influx_campaign_review_definer'),
        ('campaigns.reject_campaign_review_entry(uuid,text,text,text,text)', true,
         'influx_admin,influx_agent', 'influx_campaign_review_definer'),
        ('campaigns.guard_campaign_member_write()', false, '', 'postgres'),
        ('campaigns.withdraw_open_revision()', false, '', 'postgres'),
        ('campaigns.save_published_campaign(uuid,jsonb)', true, 'influx_advertiser',
         'influx_campaign_definer'),
        ('campaigns.submit_own_campaign(uuid,text)', true, 'influx_advertiser', 'influx_campaign_definer'),
        ('matching.queue_introduction_email(uuid,matching.introduction_email_kind,uuid,uuid,smallint)', true,
         'influx_privacy_definer', 'influx_intro_owner'),
        ('matching.queue_campaign_revised_emails(uuid)', true, 'influx_campaign_review_definer',
         'influx_intro_owner'),
        ('campaigns.served_creator_view(jsonb,uuid)', false, '', 'influx_campaign_feed_definer'),
        ('search.visible_campaigns(uuid)', false, '', 'influx_campaign_feed_definer'),
        ('search.read_open_campaign(uuid)', true, 'influx_creator', 'influx_campaign_feed_definer'),
        ('search.read_open_campaigns(text,integer,jsonb)', true, 'influx_creator',
         'influx_campaign_feed_definer'),
        ('ops.close_ended_campaigns(uuid,smallint)', true, 'influx_worker', 'influx_maintenance_definer'))
           f (signature, definer, grantees, expected_owner)
      join pg_catalog.pg_proc p on p.oid = f.signature::regprocedure
  loop
    if v_fn.owner is distinct from v_fn.expected_owner or v_fn.prosecdef <> v_fn.definer
       or v_fn.proconfig is distinct from array['search_path=""']
       or v_fn.prosrc ~* c_dynamic
       or v_fn.actual is distinct from v_fn.grantees then
      raise exception '0452: % is not the function of l4k/modele.md §2 (%, %)', v_fn.signature, v_fn.owner,
        v_fn.actual;
    end if;
  end loop;

  -- a creator never reads a revalidation column of the row: the predicate and the closure read the snapshot
  if (select p.prosrc from pg_catalog.pg_proc p
       where p.oid = 'search.visible_campaigns(uuid)'::regprocedure) ~ 'c\.(ends_on|sector_code)'
     or (select p.prosrc from pg_catalog.pg_proc p
          where p.oid = 'ops.close_ended_campaigns(uuid,smallint)'::regprocedure) ~ 'c\.ends_on' then
    raise exception '0452: a creator read or the closure reads a revalidation column of the row';
  end if;

  -- the brand's door never moves the served version, the responsible salesperson nor the first publication
  foreach r in array array['current_snapshot_id', 'first_published_at', 'owner_agent_id', 'status',
                           'advertiser_account_id']
  loop
    if r <> 'status' and pg_catalog.has_column_privilege('influx_campaign_definer', 'campaigns.campaigns', r,
                                                         'UPDATE') then
      raise exception '0452: influx_campaign_definer may write campaigns.%', r;
    end if;
  end loop;
  if pg_catalog.has_column_privilege('influx_advertiser', 'campaigns.campaigns', 'pending_revision_fields',
                                     'UPDATE')
     or pg_catalog.has_any_column_privilege('influx_creator', 'campaigns.campaigns', 'SELECT')
     or pg_catalog.has_function_privilege('influx_advertiser',
                                          'matching.queue_campaign_revised_emails(uuid)', 'EXECUTE') then
    raise exception '0452: a member writes the pending fields, reads the row or tells the candidates';
  end if;

  if not exists (select 1 from pg_catalog.pg_trigger t
                  where t.tgrelid = 'campaigns.campaigns'::regclass
                    and t.tgname = 'campaigns_close_withdraws_revision'
                    and t.tgfoid = 'campaigns.withdraw_open_revision()'::regprocedure)
     or not exists (select 1 from pg_catalog.pg_enum e
                     where e.enumtypid = 'matching.introduction_email_kind'::regtype
                       and e.enumlabel = 'campaign_revised') then
    raise exception '0452: the closure trigger or the kind campaign_revised is missing';
  end if;

  -- no owner left with CREATE
  if pg_catalog.has_schema_privilege('influx_campaign_definer', 'campaigns', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_campaign_review_definer', 'campaigns', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_campaign_feed_definer', 'campaigns', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_campaign_feed_definer', 'search', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_intro_owner', 'matching', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_maintenance_definer', 'ops', 'CREATE') then
    raise exception '0452: an owner kept CREATE';
  end if;
end
$$;
