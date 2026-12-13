-- =============================================================================
-- 0349_profiles_brand_tagline_and_first_published_year
-- -----------------------------------------------------------------------------
-- Lot 3bis / RUH, line R4g (jalons/ruh/recette-fondateur-4b.md § Arbitrage R4f; D106, amending D96 on
-- this field alone; docs/mvp/06 RG9, RG15, RG16 and its R4f amendment, RG19, RG58, RG79; ruh-fiche.md
-- invariants 2 and 5). Two data of the brand page of the mockup (proto-marque.html) that did not exist:
--   (1) the TAGLINE, profiles.advertiser_profiles.tagline: optional, one sentence of 120 characters at
--       most (code points), one line (no control character, line breaks and tabs included), one visible
--       character at least when present, ONE value in the language the brand writes it in; public layer,
--       the third public free text of the profile, MODERATED as the presentation (06 RG16, RG19): on a
--       published profile its change waits in profile_field_revisions (code advertiser.tagline, 06 RG9),
--       the validated value stays served. Never required, never in the completeness (RG58 unchanged).
--   (2) the YEAR « sur INFLUXX depuis »: first_published_year, the UTC year of first_published_at (0210,
--       written once), computed here and served in the public row of a brand, never its day, month nor
--       instant; NULL while never published. « Since » is the first publication, never the sign-up.
--
-- Eight functions recreated from their LAST version at equal signature, mode, search_path, owner and
-- EXECUTE (CREATE OR REPLACE run by the owner keeps them), the tagline added wherever the presentation
-- stands, their comments rewritten, nothing else:
--   profiles.advertiser_review_token(uuid)               (0207)  the tagline in the hashed content
--   profiles.submit_own_advertiser_profile()             (0207)  the tagline read with the values,
--         never required (profiles.advertiser_missing_required_fields() of 0203 unchanged)
--   profiles.submit_own_advertiser_revision(text, jsonb) (0209)  advertiser.tagline a moderated field of
--         the door (a text or JSON null; no required check, it is no required field)
--   profiles.guard_advertiser_member_write()             (0215)  a change of the tagline of a published
--         profile refused around the door (55000 DETAIL advertiser.tagline)
--   profiles.publish_advertiser_review_entry(uuid, text, text) (0215)  the approved tagline applied to
--         its column (its constraints apply then, file.md A4)
--   privacy.export_document(uuid, text[], jsonb)         (0340)  the tagline in advertiser_profile
--   privacy.execute_request(uuid, jsonb)                 (0340)  the erasure empties it
--   search.brand_public_row(uuid)                        (0314)  the keys tagline and
--         first_published_year (the exact keys of PublishedBrandPublicRow, apps/api)
-- Unchanged, and why: leads.read_brand_profile_attributes (0212) reads no tagline, nothing goes to Brevo
-- nor Apollo (06 RG79, D106 (5)); profiles.advertiser_missing_required_fields (0203) and the
-- completeness (packages/domain) do not know it; reject_advertiser_review_entry (0215) refuses the
-- pending revisions of an entry whatever their field.
--
-- RIGHTS (03 I-4, signalled): column rights on tagline mirror those on presentation: UPDATE for
-- influx_advertiser (it reads the table whole, 0106), SELECT for influx_identity_definer (the two
-- member doors), SELECT and UPDATE for influx_moderation_definer (the token, the application of an
-- approved revision) and influx_privacy_definer (export, erasure), SELECT for
-- influx_campaign_feed_definer (search.brand_public_row), which also reads first_published_at. NEVER
-- influx_leads_definer. No new role, no BYPASSRLS. One policy recreated, tightened only:
-- advertiser_profiles_privacy_definer_erase (0202) also checks tagline IS NULL (EC-RUH-R4g-2).
--
-- DEPLOYMENT: the former apps/api reads the public row of a door strictly (publishedBrandPublicRowSchema)
-- and refuses the two new keys: the migration, the contracts, the API and the web ship in one commit
-- (as 0348). A version token rendered before this migration and checked after it differs (the tagline
-- joined the hashed content): that decision answers stale_token (55000) and the agent opens again.
--
-- ROLLBACK (before any tagline is written): recreate the eight functions as in 0207, 0209, 0215, 0340
-- and 0314 (each as its owner) and the policy advertiser_profiles_privacy_definer_erase as in 0202;
-- revoke the column rights of section 3 (and SELECT (first_published_at) from
-- influx_campaign_feed_definer); delete the row advertiser.tagline of profiles.moderated_fields (no
-- revision may name it then); alter table profiles.advertiser_profiles drop column tagline (its
-- constraints go with it). After a tagline is written: the same, the column dropped with its values.
-- =============================================================================

-- 1. The column (06 RG15 amended by R4f; D106 (1)) ---------------------------------------------------

alter table profiles.advertiser_profiles
  add column if not exists tagline text;

alter table profiles.advertiser_profiles
  drop constraint if exists advertiser_profiles_tagline_length,
  drop constraint if exists advertiser_profiles_tagline_not_blank,
  drop constraint if exists advertiser_profiles_tagline_printable,
  -- one sentence: 120 characters at most (code points, char_length)
  add constraint advertiser_profiles_tagline_length
      check (char_length(tagline) <= 120),
  -- one visible character at least, as the presentation (0202)
  add constraint advertiser_profiles_tagline_not_blank
      check (tagline ~ '[^[:space:]]'),
  -- one line: NO control character, tab, line feed and carriage return included (\p{Cc} of the contract)
  add constraint advertiser_profiles_tagline_printable
      check (tagline !~ '[\x01-\x1F\x7F\u0080-\u009F]');

comment on column profiles.advertiser_profiles.tagline is
  'The brand''s tagline (06 RG15, RG16 amended by R4f; D106): optional, one sentence of 120 characters '
  'at most, one line, ONE value in the language the brand writes it in (no FR/EN pair, no '
  'translation). Public once moderated: the third public free text (RG19), re-validated on a '
  'published profile (RG9, advertiser.tagline). Never required, never in the completeness (RG58), '
  'never sent to Brevo nor Apollo (RG79), never journalled (D60). Exported; emptied by the erasure.';

-- 2. The moderated field (04 §5.2; 06 RG9; file.md A4) -----------------------------------------------
-- The end-state assertion of 0207 that counted six brand codes ran once, with 0207; it is no constraint.

insert into profiles.moderated_fields (code, profile_kind, target_table, label_key) values
  ('advertiser.tagline', 'advertiser', 'profiles.advertiser_profiles', 'field.advertiser.tagline')
on conflict (code) do nothing;

-- 3. The column rights: those of the presentation, never more ---------------------------------------

grant update (tagline) on profiles.advertiser_profiles to influx_advertiser;
grant select (tagline) on profiles.advertiser_profiles to influx_identity_definer;
grant select (tagline), update (tagline) on profiles.advertiser_profiles to influx_moderation_definer;
grant select (tagline), update (tagline) on profiles.advertiser_profiles to influx_privacy_definer;
grant select (tagline, first_published_at) on profiles.advertiser_profiles
   to influx_campaign_feed_definer;

-- 4. The erasure empties the tagline too (0202 §5, EC-L2B-05-6; tightened, EC-RUH-R4g-2) ----------------

drop policy if exists advertiser_profiles_privacy_definer_erase on profiles.advertiser_profiles;
create policy advertiser_profiles_privacy_definer_erase on profiles.advertiser_profiles
  for update to influx_privacy_definer
  using (exists (select 1 from identity.accounts a
                  where a.id = advertiser_profiles.account_id and a.status = 'deleted'))
  with check (legal_name = '[deleted]'
              and primary_sector_code is null and company_size_band is null
              and website_domain is null and presentation is null and tagline is null
              and exclusivity_band is null
              and collaboration_rhythm is null and offers_non_monetary is null
              and contact_role is null and completeness_percent is null);

-- 5. The version token (0207 §7, owned by the migration role) ----------------------------------------

create or replace function profiles.advertiser_review_token(p_account_id uuid)
returns text
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_profile  jsonb;
begin
  select pg_catalog.jsonb_build_object(
           'legal_name',           p.legal_name,
           'primary_sector',       p.primary_sector_code,
           'company_size',         p.company_size_band,
           'country',              a.country_code,
           'website_domain',       p.website_domain,
           'presentation',         p.presentation,
           'tagline',              p.tagline,
           'exclusivity',          p.exclusivity_band,
           'collaboration_rhythm', p.collaboration_rhythm,
           'offers_non_monetary',  p.offers_non_monetary,
           'contact_role',         p.contact_role)
    into v_profile
    from profiles.advertiser_profiles p
    join identity.accounts a on a.id = p.account_id
   where p.account_id = p_account_id;
  if not found then
    return null;
  end if;

  return pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.jsonb_build_object(
    'profile', v_profile,
    'secondary_sectors', (select pg_catalog.jsonb_agg(s.sector_code order by s.slot)
                            from profiles.advertiser_secondary_sectors s
                           where s.account_id = p_account_id),
    'target_markets', (select pg_catalog.jsonb_agg(m.country_code order by m.slot)
                         from profiles.advertiser_target_markets m
                        where m.account_id = p_account_id),
    'working_languages', (select pg_catalog.jsonb_agg(w.language_code order by w.language_code)
                            from profiles.advertiser_working_languages w
                           where w.account_id = p_account_id),
    'topics', (select pg_catalog.jsonb_agg(t.topic_code order by t.slot)
                 from profiles.advertiser_topics t
                where t.account_id = p_account_id),
    'networks', (select pg_catalog.jsonb_agg(n.network_code order by n.network_code)
                   from profiles.advertiser_networks n
                  where n.account_id = p_account_id),
    'formats', (select pg_catalog.jsonb_agg(f.format_code order by f.format_code)
                  from profiles.advertiser_formats f
                 where f.account_id = p_account_id),
    'audience_countries', (select pg_catalog.jsonb_agg(c.country_code order by c.slot)
                             from profiles.advertiser_audience_countries c
                            where c.account_id = p_account_id),
    'usage_rights', (select pg_catalog.jsonb_agg(u.usage_right_code order by u.usage_right_code)
                       from profiles.advertiser_usage_rights u
                      where u.account_id = p_account_id),
    'contact', (select pg_catalog.jsonb_build_array(d.contact_first_name, d.contact_email,
                                                    d.contact_phone, d.contact_url)
                  from profiles.advertiser_contact_details d
                 where d.account_id = p_account_id),
    -- the logo shown and the logo under review (`in_review`, 06): the text keeps the comparison
    -- valid before the enum value exists
    'logos', (select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(l.id, l.state)
                                          order by l.id)
                from profiles.brand_logo_objects l
               where l.account_id = p_account_id
                 and l.state::text in ('active', 'in_review')),
    'revisions', (select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
                                                r.id, r.field_code, r.row_key, r.proposed_value)
                                              order by r.id)
                    from profiles.profile_field_revisions r
                   where r.account_id = p_account_id and r.status = 'pending_review')
  )::text, 'UTF8')), 'hex');
end
$$;

comment on function profiles.advertiser_review_token(uuid) is
  'Version token of a brand profile under examination (file.md A3, L2BS-1): the SHA-256, in hex, '
  'of what the agent examines — the profile content (its tagline included since 0349, D106) and the '
  'country of the account, the eight '
  'lists in their order, the contact person, the active and in_review logos, the pending '
  'revisions — never stored; rendered at the opening of an entry and recomputed at the decision '
  '(07), a different token refuses the decision (55000 stale_token). Status, dates and '
  'completeness are not content (EC-L2C-05-6). NULL without a profile. SECURITY INVOKER: its '
  'callers read those tables with their own rights; no grant here.';

revoke all on function profiles.advertiser_review_token(uuid)
  from public, anon, authenticated, service_role;

-- 6. The member doors, as influx_identity_definer (0207 §8, 0209 §4.2) --------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_identity_definer', current_user);
end
$$;
grant create on schema profiles to influx_identity_definer;
set role influx_identity_definer;

create or replace function profiles.submit_own_advertiser_profile()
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
  v_account  uuid := influx.current_account_id();
  v_status   text;
  v_at       timestamptz;
  v_values   jsonb;
  v_missing  text[];
  v_entry    uuid;
begin
  if v_account is null or influx.current_account_role() is distinct from 'advertiser' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- The row lock serialises two submissions (double click, second tab): the second one reads the
  -- state the first one committed, and finds its entry.
  select p.status::text, p.submitted_at,
         pg_catalog.jsonb_build_object(
           'legal_name',         p.legal_name,
           'primary_sector',     p.primary_sector_code,
           'company_size',       p.company_size_band,
           'country',            a.country_code,
           'target_markets',     (select pg_catalog.jsonb_agg(m.country_code)
                                    from profiles.advertiser_target_markets m
                                   where m.account_id = p.account_id),
           'working_languages',  (select pg_catalog.jsonb_agg(w.language_code)
                                    from profiles.advertiser_working_languages w
                                   where w.account_id = p.account_id),
           'presentation',       p.presentation,
           -- D106 (0349): carried, never required (06 RG58 and the list of 0203 unchanged)
           'tagline',            p.tagline,
           'topics',             (select pg_catalog.jsonb_agg(t.topic_code)
                                    from profiles.advertiser_topics t
                                   where t.account_id = p.account_id),
           'networks',           (select pg_catalog.jsonb_agg(n.network_code)
                                    from profiles.advertiser_networks n
                                   where n.account_id = p.account_id),
           'formats',            (select pg_catalog.jsonb_agg(f.format_code)
                                    from profiles.advertiser_formats f
                                   where f.account_id = p.account_id),
           'audience_countries', (select pg_catalog.jsonb_agg(c.country_code)
                                    from profiles.advertiser_audience_countries c
                                   where c.account_id = p.account_id),
           'contact_role',       p.contact_role)
    into v_status, v_at, v_values
    from profiles.advertiser_profiles p
    join identity.accounts a on a.id = p.account_id and a.status = 'active'
   where p.account_id = v_account
     for update of p;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- Edge case 3: submitted again while waiting, nothing is written (the entry is already open).
  if v_status = 'pending_review' then
    return query select v_status, v_at, false;
    return;
  end if;
  -- Edge case 5, RG6: published and suspended are left by a decision of INFLUX only.
  if v_status not in ('draft', 'rejected') then
    raise exception 'a % brand profile cannot be submitted', v_status
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- RG5: every required field, the first missing one named (RG61: the order of the form).
  v_missing := profiles.advertiser_missing_required_fields(v_values);
  if pg_catalog.cardinality(v_missing) > 0 then
    raise exception 'required field missing: %', v_missing[1]
      using errcode = 'check_violation', detail = v_missing[1];
  end if;

  update profiles.advertiser_profiles p
     set status = 'pending_review', submitted_at = pg_catalog.now()
   where p.account_id = v_account
  returning p.submitted_at into v_at;

  -- file.md A1: the entry of queue 1, in the transaction of the submission; an entry still open
  -- (none is expected after a refusal, which closes it) is kept, never doubled. Its deadlines are
  -- written by the trigger of the table (04 §5.6).
  select e.id into v_entry
    from profiles.advertiser_review_entries e
   where e.account_id = v_account and e.state = 'open';
  if v_entry is null then
    insert into profiles.advertiser_review_entries (account_id, kind)
    values (v_account, 'submission')
    returning id into v_entry;
  end if;

  -- The register, in the transaction of the fact; last: the chain lock is held until COMMIT
  -- (04 §7.2).
  perform audit.append('profile.submitted', 'advertiser_profile', v_account,
                       pg_catalog.jsonb_build_object('from_status', v_status, 'entry_id', v_entry));
  return query select 'pending_review'::text, v_at, true;
end
$$;

comment on function profiles.submit_own_advertiser_profile() is
  '06 RG5, RG6, edge cases 3 and 5; file.md A1: an active advertiser submits his own brand profile. '
  'From draft or rejected, with no required field missing (profiles.advertiser_missing_required_'
  'fields()): in ONE transaction, status pending_review, submitted_at now(), the entry `submission` '
  'of queue 1 opened (profiles.advertiser_review_entries, deadlines by its trigger; an open entry is '
  'kept), the register line profile.submitted {from_status, entry_id}; returns (pending_review, '
  'instant, true). Already pending_review: nothing written, returns (pending_review, instant of the '
  'submission, false). 23514 with the code of the first missing field (message and DETAIL), 55000 '
  'from published or suspended, 42501 outside an active advertiser account holding a profile. '
  'The tagline (0349, D106) is read with the values and is no required field. SECURITY DEFINER '
  'owned by influx_identity_definer, empty search_path; EXECUTE for influx_advertiser only.';

revoke all on function profiles.submit_own_advertiser_profile()
  from public, anon, authenticated, service_role;
grant execute on function profiles.submit_own_advertiser_profile() to influx_advertiser;

create or replace function profiles.submit_own_advertiser_revision(p_field_code text, p_value jsonb)
returns table (
  revision_status  profiles.revision_status,
  entry_id         uuid
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- the account comes from the transaction context (03 P2), never a parameter
  v_account        uuid := influx.current_account_id();
  v_status         text;
  v_live           jsonb;
  v_value          jsonb := p_value;
  v_validated      jsonb;
  v_required       text;
  v_logo_text      text;
  v_logo           uuid;
  v_pending_id     uuid;
  v_pending_value  jsonb;
  v_entry          uuid;
begin
  if v_account is null or influx.current_account_role() is distinct from 'advertiser' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- The row lock serialises the doors of the account and a decision (07): one pending revision per
  -- field, one open entry per account.
  select p.status::text,
         pg_catalog.jsonb_build_object(
           'advertiser.brand_name',     p.legal_name,
           'advertiser.presentation',   p.presentation,
           'advertiser.tagline',        p.tagline,
           'advertiser.website_domain', p.website_domain,
           'advertiser.contact_role',   p.contact_role,
           'advertiser.primary_sector', p.primary_sector_code,
           'advertiser.logo', pg_catalog.jsonb_build_object('logo_object_id',
             (select l.id from profiles.brand_logo_objects l
               where l.account_id = p.account_id and l.state = 'active')))
    into v_status, v_live
    from profiles.advertiser_profiles p
    join identity.accounts a on a.id = p.account_id and a.status = 'active'
   where p.account_id = v_account
     for update of p;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  perform 1 from profiles.moderated_fields f
   where f.code = p_field_code and f.profile_kind = 'advertiser' and f.is_active;
  if not found or not (v_live ? p_field_code) then
    raise exception 'not a moderated field of a brand profile' using errcode = 'invalid_parameter_value';
  end if;

  -- file.md A3: direct outside `published` (the guard refuses `suspended`), a revision on `published`
  if v_status <> 'published' then
    raise exception 'a % brand profile takes no revision', v_status
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  if p_value is null then
    raise exception 'a revision carries a value (JSON null to remove)'
      using errcode = 'invalid_parameter_value';
  end if;

  -- file.md A4: the type and the required at the door, the constraints of the column at the approval
  if p_field_code = 'advertiser.logo' then
    if pg_catalog.jsonb_typeof(p_value) <> 'object'
       or not (p_value ? 'logo_object_id')
       or (select count(*) from pg_catalog.jsonb_object_keys(p_value)) <> 1
       or pg_catalog.jsonb_typeof(p_value -> 'logo_object_id') not in ('string', 'null') then
      raise exception 'a logo revision is {"logo_object_id": uuid or null}'
        using errcode = 'invalid_parameter_value';
    end if;
    v_logo_text := p_value ->> 'logo_object_id';
    if v_logo_text is not null then
      if v_logo_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'not a logo of this brand' using errcode = 'invalid_parameter_value';
      end if;
      v_logo := v_logo_text::uuid;
      perform 1 from profiles.brand_logo_objects l
       where l.id = v_logo and l.account_id = v_account and l.state in ('in_review', 'active');
      if not found then
        raise exception 'not a logo of this brand' using errcode = 'invalid_parameter_value';
      end if;
    end if;
    v_value := pg_catalog.jsonb_build_object('logo_object_id', v_logo);
    -- EC-L2C-06-5: an object no longer proposed is not left behind
    update profiles.brand_logo_objects l
       set state = 'purging', purge_requested_at = pg_catalog.now()
     where l.account_id = v_account and l.state = 'in_review' and l.id is distinct from v_logo;
  else
    if pg_catalog.jsonb_typeof(p_value) not in ('string', 'null') then
      raise exception 'this field takes a text or null' using errcode = 'invalid_parameter_value';
    end if;
    v_required := case p_field_code
                    when 'advertiser.brand_name'     then 'legal_name'
                    when 'advertiser.presentation'   then 'presentation'
                    when 'advertiser.contact_role'   then 'contact_role'
                    when 'advertiser.primary_sector' then 'primary_sector'
                  end;
    if v_required is not null
       and v_required = any (profiles.advertiser_missing_required_fields(
                               pg_catalog.jsonb_build_object(v_required, p_value))) then
      raise exception 'required field missing: %', v_required
        using errcode = 'check_violation', detail = v_required;
    end if;
  end if;

  v_validated := v_live -> p_field_code;

  select r.id, r.proposed_value, r.advertiser_review_entry_id
    into v_pending_id, v_pending_value, v_entry
    from profiles.profile_field_revisions r
   where r.account_id = v_account and r.field_code = p_field_code and r.status = 'pending_review';

  -- file.md A3: back to the validated value, no forced reading
  if v_value = v_validated then
    if v_pending_id is null then
      return query select null::profiles.revision_status, null::uuid;
      return;
    end if;
    update profiles.profile_field_revisions r
       set status = 'withdrawn', closed_at = pg_catalog.now()
     where r.id = v_pending_id;
    update profiles.advertiser_review_entries e
       set state = 'withdrawn', closed_at = pg_catalog.now()
     where e.id = v_entry and e.state = 'open' and e.kind = 'revision'
       and not exists (select 1 from profiles.profile_field_revisions r
                        where r.advertiser_review_entry_id = v_entry
                          and r.status = 'pending_review');
    perform audit.append('profile.revision_withdrawn', 'advertiser_profile', v_account,
                         pg_catalog.jsonb_build_object('field_code', p_field_code,
                                                       'entry_id', v_entry));
    return query select 'withdrawn'::profiles.revision_status, v_entry;
    return;
  end if;

  if v_pending_id is not null then
    if v_pending_value = v_value then
      return query select 'pending_review'::profiles.revision_status, v_entry;
      return;
    end if;
    update profiles.profile_field_revisions r
       set status = 'superseded', closed_at = pg_catalog.now()
     where r.id = v_pending_id;
  else
    select e.id into v_entry
      from profiles.advertiser_review_entries e
     where e.account_id = v_account and e.state = 'open';
    if v_entry is null then
      -- its deadlines are written by the trigger of the table (04 §5.6)
      insert into profiles.advertiser_review_entries (account_id, kind)
      values (v_account, 'revision')
      returning id into v_entry;
    end if;
  end if;

  insert into profiles.profile_field_revisions
    (account_id, field_code, proposed_value, advertiser_review_entry_id)
  values (v_account, p_field_code, v_value, v_entry);

  -- The register, in the transaction of the fact; last: the chain lock is held until COMMIT (04 §7.2).
  perform audit.append('profile.revision_submitted', 'advertiser_profile', v_account,
                       pg_catalog.jsonb_build_object('field_code', p_field_code,
                                                     'entry_id', v_entry));
  return query select 'pending_review'::profiles.revision_status, v_entry;
end
$$;

comment on function profiles.submit_own_advertiser_revision(text, jsonb) is
  '06 RG9, CA15; file.md A3, A4; D106 (0349, advertiser.tagline, never required): an active '
  'advertiser proposes a change of a moderated field of his '
  'PUBLISHED profile; the live row keeps the validated value. p_value: a JSON text, or JSON null to '
  'remove; the logo: {"logo_object_id": uuid or null}. In ONE transaction (the profile row locked): '
  'the revision deposited, the pending one of the field superseded, the entry joined or created '
  '(`revision`), the register line profile.revision_submitted {field_code, entry_id}; returns '
  '(pending_review, entry). The validated value: the pending revision withdrawn, its `revision` entry '
  'too when nothing is left, line profile.revision_withdrawn; returns (withdrawn, entry). The value '
  'already pending: nothing written, (pending_review, entry). Nothing to do: (NULL, NULL). 22023 for '
  'an unknown or inactive field, a value of the wrong type or a logo that is not an own in_review or '
  'active row; 23514 with the code as DETAIL for a required field emptied '
  '(advertiser_missing_required_fields); 55000 unless published; 42501 outside an active advertiser '
  'account holding a profile. SECURITY DEFINER owned by influx_identity_definer, empty search_path; '
  'EXECUTE for influx_advertiser only.';

revoke all on function profiles.submit_own_advertiser_revision(text, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function profiles.submit_own_advertiser_revision(text, jsonb) to influx_advertiser;

reset role;
revoke create on schema profiles from influx_identity_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 7. The guard (0215 §4, owned by the migration role) -------------------------------------------------

create or replace function profiles.guard_advertiser_member_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_account  uuid;
  v_status   text;
  v_field    text;
begin
  -- The two roles a member acts under; the erasure, the purge and the decisions are not members.
  if current_user not in ('influx_advertiser', 'influx_identity_definer') then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_table_name = 'advertiser_profiles' then
    -- a BEFORE ROW trigger sees the latest version of the row it updates
    v_status := old.status::text;
    -- L2CS-3, RG6: the submission door is the member's only move of the state; every other one
    -- (published, rejected, suspended, back to draft) is a decision of an agent or an admin
    if new.status is distinct from old.status and new.status::text <> 'pending_review' then
      raise exception 'a member moves a brand profile to pending_review only'
        using errcode = 'object_not_in_prerequisite_state', detail = 'status';
    end if;
  else
    if tg_op = 'DELETE' then
      v_account := old.account_id;
    else
      v_account := new.account_id;
    end if;
    -- FOR SHARE: a decision (07) waits for this write, or this write waits for the decision. No row
    -- (somebody else's account): the policy of the table refuses it.
    select p.status::text into v_status
      from profiles.advertiser_profiles p
     where p.account_id = v_account
       for share of p;
  end if;

  if v_status = 'suspended' then
    raise exception 'a suspended brand profile is frozen'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  if v_status = 'published' then
    if tg_table_name = 'advertiser_profiles' then
      select c.code into v_field
        from (values
               ('advertiser.brand_name',     new.legal_name is distinct from old.legal_name),
               ('advertiser.presentation',   new.presentation is distinct from old.presentation),
               ('advertiser.tagline',        new.tagline is distinct from old.tagline),
               ('advertiser.website_domain', new.website_domain is distinct from old.website_domain),
               ('advertiser.contact_role',   new.contact_role is distinct from old.contact_role),
               ('advertiser.primary_sector', new.primary_sector_code is distinct from old.primary_sector_code)
             ) as c (code, changed)
       where c.changed and profiles.moderated_field_is_active(c.code)
       limit 1;
    elsif tg_table_name = 'brand_logo_objects' then
      -- the active logo is the validated one: nothing moves into or out of `active`
      if (tg_op <> 'INSERT' and old.state = 'active') or (tg_op <> 'DELETE' and new.state = 'active') then
        if profiles.moderated_field_is_active('advertiser.logo') then
          v_field := 'advertiser.logo';
        end if;
      end if;
    end if;
    if v_field is not null then
      raise exception 'a moderated field of a published brand profile goes through a revision'
        using errcode = 'object_not_in_prerequisite_state', detail = v_field;
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

comment on function profiles.guard_advertiser_member_write() is
  'file.md A4, L2BS-1, 06 RG6, RG9: BEFORE trigger on the brand profile, its eight lists, its contact '
  'person and its logo rows. When current_user is influx_advertiser or influx_identity_definer: a '
  'change of the profile status to anything but pending_review is refused (DETAIL status, L2CS-3, '
  '0215); suspended refuses every write; published refuses the change of an active moderated column, '
  'and any move of a logo into or out of active; the tagline is such a column (0349, D106). 55000, '
  'the field code as DETAIL. SECURITY INVOKER '
  '(it reads current_user), empty search_path, executed by nobody directly.';

revoke all on function profiles.guard_advertiser_member_write()
  from public, anon, authenticated, service_role;

-- 8. The publication, as influx_moderation_definer (0215 §2.3) ----------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_moderation_definer', current_user);
end
$$;
grant create on schema profiles to influx_moderation_definer;
set role influx_moderation_definer;

create or replace function profiles.publish_advertiser_review_entry(
  p_entry_id          uuid,
  p_review_token      text,
  p_internal_comment  text
)
returns table (
  decided_at         timestamptz,
  sla_breached       boolean,
  first_publication  boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller    uuid := profiles.require_review_agent(false);
  v_account   uuid;
  v_status    text;
  v_first     boolean;
  v_entry     record;
  v_rev       record;
  v_logo      uuid;
  v_text      text;
  v_fields    text[] := '{}';
  v_values    jsonb;
  v_missing   text[];
  v_decided   timestamptz;
  v_late      boolean;
  v_decision  uuid := pg_catalog.gen_random_uuid();
  v_lead      uuid := pg_catalog.gen_random_uuid();
begin
  if p_internal_comment is not null
     and (pg_catalog.char_length(p_internal_comment) not between 1 and 1000
          or p_internal_comment !~ '[^[:space:]]'
          or p_internal_comment ~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F\u0080-\u009F]') then
    raise exception 'the internal comment is 1 to 1 000 printable characters'
      using errcode = 'invalid_parameter_value', detail = 'internal_comment';
  end if;

  select e.account_id into v_account
    from profiles.advertiser_review_entries e
   where e.id = p_entry_id;
  -- 15 RG36, L2CS-2 (0215): an account the caller HOLDS is his to hold, never to decide
  if not found or v_account = v_caller
     or exists (select 1 from identity.accounts a
                 where a.id = v_account and a.owner_agent_id = v_caller) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- The profile row FIRST, as every member door of the account (0209), then the entry: a member
  -- write waits for this decision, or this decision reads it (file.md A3).
  select p.status::text, p.first_published_at is null
    into v_status, v_first
    from profiles.advertiser_profiles p
   where p.account_id = v_account
     for update of p;

  select e.kind::text as kind, e.state::text as state, e.claimed_by_account_id, e.claim_expires_at
    into v_entry
    from profiles.advertiser_review_entries e
   where e.id = p_entry_id
     for update;
  if v_entry.state <> 'open' then
    raise exception 'the entry is closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;
  -- 06 CA18: no decision without a live claim of the caller
  if v_entry.claimed_by_account_id is distinct from v_caller
     or v_entry.claim_expires_at <= pg_catalog.now() then
    raise exception 'the caller holds no live claim on this entry'
      using errcode = 'lock_not_available',
            detail = case when v_entry.claim_expires_at > pg_catalog.now()
                          then v_entry.claimed_by_account_id::text else 'none' end;
  end if;
  -- file.md A3, L2BS-1: the version examined
  if p_review_token is null
     or p_review_token is distinct from profiles.advertiser_review_token(v_account) then
    raise exception 'the profile changed since it was opened'
      using errcode = 'object_not_in_prerequisite_state', detail = 'stale_token';
  end if;
  -- EC-L2C-07-6
  if not ((v_entry.kind = 'submission' and v_status = 'pending_review')
          or (v_entry.kind = 'revision' and v_status = 'published')) then
    raise exception 'a % entry is not decided on a % profile', v_entry.kind, v_status
      using errcode = 'object_not_in_prerequisite_state', detail = 'profile_state';
  end if;

  -- RG9: every pending value applied, its revision approved, in this transaction; the constraints of
  -- the column apply now (file.md A4)
  for v_rev in
    select r.id, r.field_code, r.proposed_value
      from profiles.profile_field_revisions r
     where r.advertiser_review_entry_id = p_entry_id and r.status = 'pending_review'
     order by r.field_code
  loop
    if v_rev.field_code = 'advertiser.logo' then
      v_logo := (v_rev.proposed_value ->> 'logo_object_id')::uuid;
      if v_logo is not null then
        perform 1 from profiles.brand_logo_objects l
         where l.id = v_logo and l.account_id = v_account and l.state = 'in_review';
        if not found then
          raise exception 'the proposed logo is no longer under review'
            using errcode = 'object_not_in_prerequisite_state', detail = 'stale_token';
        end if;
      end if;
      -- one active logo per brand: the previous one leaves first
      update profiles.brand_logo_objects l
         set state = 'purging', purge_requested_at = pg_catalog.now()
       where l.account_id = v_account and l.state = 'active';
      if v_logo is not null then
        update profiles.brand_logo_objects l
           set state = 'active', activated_at = pg_catalog.now()
         where l.id = v_logo;
      end if;
    else
      v_text := v_rev.proposed_value #>> '{}';
      case v_rev.field_code
        when 'advertiser.brand_name' then
          update profiles.advertiser_profiles p set legal_name = v_text where p.account_id = v_account;
        when 'advertiser.presentation' then
          update profiles.advertiser_profiles p set presentation = v_text where p.account_id = v_account;
        when 'advertiser.tagline' then
          update profiles.advertiser_profiles p set tagline = v_text where p.account_id = v_account;
        when 'advertiser.website_domain' then
          update profiles.advertiser_profiles p set website_domain = v_text where p.account_id = v_account;
        when 'advertiser.contact_role' then
          update profiles.advertiser_profiles p set contact_role = v_text where p.account_id = v_account;
        when 'advertiser.primary_sector' then
          update profiles.advertiser_profiles p set primary_sector_code = v_text
           where p.account_id = v_account;
        else
          raise exception 'no application for the field %', v_rev.field_code
            using errcode = 'invalid_parameter_value';
      end case;
    end if;
    update profiles.profile_field_revisions r
       set status = 'approved', closed_at = pg_catalog.now()
     where r.id = v_rev.id;
    v_fields := v_fields || v_rev.field_code;
  end loop;

  -- 06 RG5, L2BS-1: the required fields of the version published (0203)
  select pg_catalog.jsonb_build_object(
           'legal_name',         p.legal_name,
           'primary_sector',     p.primary_sector_code,
           'company_size',       p.company_size_band,
           'country',            a.country_code,
           'target_markets',     (select pg_catalog.jsonb_agg(m.country_code)
                                    from profiles.advertiser_target_markets m
                                   where m.account_id = p.account_id),
           'working_languages',  (select pg_catalog.jsonb_agg(w.language_code)
                                    from profiles.advertiser_working_languages w
                                   where w.account_id = p.account_id),
           'presentation',       p.presentation,
           'tagline',            p.tagline,
           'topics',             (select pg_catalog.jsonb_agg(t.topic_code)
                                    from profiles.advertiser_topics t
                                   where t.account_id = p.account_id),
           'networks',           (select pg_catalog.jsonb_agg(n.network_code)
                                    from profiles.advertiser_networks n
                                   where n.account_id = p.account_id),
           'formats',            (select pg_catalog.jsonb_agg(f.format_code)
                                    from profiles.advertiser_formats f
                                   where f.account_id = p.account_id),
           'audience_countries', (select pg_catalog.jsonb_agg(c.country_code)
                                    from profiles.advertiser_audience_countries c
                                   where c.account_id = p.account_id),
           'contact_role',       p.contact_role)
    into v_values
    from profiles.advertiser_profiles p
    join identity.accounts a on a.id = p.account_id
   where p.account_id = v_account;
  v_missing := profiles.advertiser_missing_required_fields(v_values);
  if pg_catalog.cardinality(v_missing) > 0 then
    raise exception 'required field missing: %', v_missing[1]
      using errcode = 'check_violation', detail = v_missing[1];
  end if;

  update profiles.advertiser_profiles p
     set status = 'published',
         first_published_at = coalesce(p.first_published_at, pg_catalog.now())
   where p.account_id = v_account;

  update profiles.advertiser_review_entries e
     set state = 'published', decided_by_account_id = v_caller, decided_at = pg_catalog.now(),
         internal_comment = p_internal_comment, closed_at = pg_catalog.now()
   where e.id = p_entry_id
  returning e.decided_at, e.sla_breached into v_decided, v_late;

  -- 06 RG69: the decision e-mail, in the brand's language, rendered by the worker (09, D69); its
  -- code in the payload, without which 0111 refuses any success of a transactional line (0211)
  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
  values (v_decision, 'profile.decision', 'brevo_transactional', 'account:' || v_account::text, 100,
          pg_catalog.jsonb_build_object('event_id', v_decision, 'account_id', v_account,
                                        'entry_id', p_entry_id,
                                        'email_code', 'profile.decision'),
          'profile.decision:' || p_entry_id::text);
  -- 06 RG78: profile.completed once per account, lead.updated afterwards; ids only (05 RG74)
  insert into leads.outbox_events
    (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
  select v_lead, case when v_first then 'profile.completed' else 'lead.updated' end, d.destination,
         'account:' || v_account::text, 100,
         pg_catalog.jsonb_build_object('event_id', v_lead, 'account_id', v_account),
         case when v_first then 'profile.completed:' || v_account::text
              else 'lead.updated:' || v_lead::text end
    from (values ('brevo_contact'::leads.outbox_destination),
                 ('apollo_contact'::leads.outbox_destination)) d (destination);

  -- The register, in the transaction of the fact; last (04 §7.2)
  perform audit.append('profile.published', 'advertiser_profile', v_account,
                       pg_catalog.jsonb_build_object('entry_id', p_entry_id,
                                                     'kind', v_entry.kind,
                                                     'fields', pg_catalog.to_jsonb(v_fields),
                                                     'late', v_late));
  return query select v_decided, v_late, v_first;
end
$$;

comment on function profiles.publish_advertiser_review_entry(uuid, text, text) is
  '06 RG6, RG9, RG65, RG69, RG78; 15 C6, C8; file.md A2, A3: the holder of a live claim publishes an '
  'entry of queue 1. The profile row locked first, then the entry; the version token recomputed and '
  'compared; in ONE transaction: each pending revision applied to its column (logo: the in_review '
  'object active, the previous active one purging) and approved, the required fields recontrolled, '
  'status published, first_published_at written once, the entry published (decider, instant, '
  'internal comment), profile.decision to brevo_transactional (key profile.decision:<entry>, '
  'payload {event_id, account_id, entry_id, email_code = profile.decision}, 0211), '
  'profile.completed to brevo_contact and apollo_contact at the first publication (key '
  'profile.completed:<account>), lead.updated otherwise, the line profile.published {entry_id, kind, '
  'fields, late}. Returns (decided_at, sla_breached, first_publication). 55P03 no live claim of the '
  'caller (DETAIL holder or none), 55000 entry_closed, stale_token or profile_state, 23514 a required '
  'field missing (DETAIL its code) or a column constraint, 22023 internal_comment, 42501 as the '
  'opening (an account the caller holds included, 0215). The tagline is applied as the presentation '
  '(0349, D106). SECURITY DEFINER owned by '
  'influx_moderation_definer; EXECUTE for influx_agent and influx_admin.';

reset role;
revoke create on schema profiles from influx_moderation_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_moderation_definer', current_user);
end
$$;

-- 9. E-5, as influx_privacy_definer, from its 0340 versions: the tagline exported, then emptied --------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_privacy_definer', current_user);
end
$$;
grant create on schema privacy to influx_privacy_definer;
set role influx_privacy_definer;

-- 9.1 The export (0137 ... 0338, 0340): the tagline in advertiser_profile ------------------------------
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
                                       'engagement', n.engagement_band)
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
    'activity_log', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', e.event_type, 'occurred_at', privacy.iso_utc(e.occurred_at),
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
                                    where d.requester_account_id = p_account_id))), '[]'::jsonb),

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
  'figures, bands and exact audience, the refused sectors, the history of the metrics (an agent '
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
  'campaigns, an internal or system actor shown as INFLUX. p_addresses: privacy.account_addresses(). SECURITY INVOKER owned by '
  'influx_privacy_definer, NO grant.';

-- 9.2 The execution (0150 ... 0338, 0340): the erasure empties the tagline -----------------------------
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
  '{request_id}; returns (erasure, auth_user_id) for the GoTrue deletion after the commit. SECURITY '
  'DEFINER owned by influx_privacy_definer, empty search_path; EXECUTE for influx_privacy ONLY.';

reset role;
revoke create on schema privacy from influx_privacy_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_privacy_definer', current_user);
end
$$;

-- 10. The public row of a published brand, as influx_campaign_feed_definer (0314 §6.4) -----------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_feed_definer', current_user);
end
$$;
grant create on schema search to influx_campaign_feed_definer;
set role influx_campaign_feed_definer;

create or replace function search.brand_public_row(p_advertiser_account_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
           'legal_name',           p.legal_name,
           'country',              a.country_code::text,
           'primary_sector_code',  p.primary_sector_code,
           'company_size_band',    p.company_size_band,
           'website_domain',       p.website_domain,
           'presentation',         p.presentation,
           -- D106: the validated tagline, NULL without one
           'tagline',              p.tagline,
           'exclusivity_band',     p.exclusivity_band,
           'collaboration_rhythm', p.collaboration_rhythm,
           'offers_non_monetary',  p.offers_non_monetary,
           'contact_role',         p.contact_role,
           'has_logo',             exists (select 1 from profiles.brand_logo_objects lo
                                            where lo.account_id = p.account_id
                                              and lo.state = 'active'),
           -- EC-L3D-02-5: the latest holding badge, its date in ISO_UTC
           'badge_granted_at',     (select pg_catalog.to_char(
                                             pg_catalog.timezone('UTC', b.granted_at),
                                             'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
                                      from verification.badges b
                                     where b.account_id = p.account_id
                                       and b.level = 'brand_verified'
                                       and b.state in ('active', 'to_refresh')
                                     order by b.granted_at desc
                                     limit 1),
           -- D106: the UTC year of the FIRST publication, never its day, month nor instant
           'first_published_year', extract(year from pg_catalog.timezone('UTC', p.first_published_at))::integer,
           -- the eight lists in the order of listColumn(): their slot, or their code
           'secondarySectors',     coalesce((select pg_catalog.jsonb_agg(l.sector_code::text
                                                                         order by l.slot)
                                               from profiles.advertiser_secondary_sectors l
                                              where l.account_id = p.account_id), '[]'::jsonb),
           'targetMarkets',        coalesce((select pg_catalog.jsonb_agg(l.country_code::text
                                                                         order by l.slot)
                                               from profiles.advertiser_target_markets l
                                              where l.account_id = p.account_id), '[]'::jsonb),
           'workingLanguages',     coalesce((select pg_catalog.jsonb_agg(l.language_code::text
                                                                         order by l.language_code)
                                               from profiles.advertiser_working_languages l
                                              where l.account_id = p.account_id), '[]'::jsonb),
           'topics',               coalesce((select pg_catalog.jsonb_agg(l.topic_code::text
                                                                         order by l.slot)
                                               from profiles.advertiser_topics l
                                              where l.account_id = p.account_id), '[]'::jsonb),
           'networks',             coalesce((select pg_catalog.jsonb_agg(l.network_code::text
                                                                         order by l.network_code)
                                               from profiles.advertiser_networks l
                                              where l.account_id = p.account_id), '[]'::jsonb),
           'formats',              coalesce((select pg_catalog.jsonb_agg(l.format_code::text
                                                                         order by l.format_code)
                                               from profiles.advertiser_formats l
                                              where l.account_id = p.account_id), '[]'::jsonb),
           'audienceCountries',    coalesce((select pg_catalog.jsonb_agg(l.country_code::text
                                                                         order by l.slot)
                                               from profiles.advertiser_audience_countries l
                                              where l.account_id = p.account_id), '[]'::jsonb),
           'usageRights',          coalesce((select pg_catalog.jsonb_agg(l.usage_right_code::text
                                                                         order by l.usage_right_code)
                                               from profiles.advertiser_usage_rights l
                                              where l.account_id = p.account_id), '[]'::jsonb))
    from profiles.advertiser_profiles p
    join identity.accounts a on a.id = p.account_id
   where p.account_id = p_advertiser_account_id
     and p.status = 'published'
$$;

comment on function search.brand_public_row(uuid) is
  'l3d/modele.md §1 (0314, 0349; 11 RG15, RG16, CA5; D46, D106): the public row of the PUBLISHED brand profile '
  'p_advertiser_account_id, the exact keys of PublishedBrandPublicRow (apps/api '
  'profiles/repository.ts): legal_name, country, primary_sector_code, company_size_band, '
  'website_domain, presentation, tagline (D106), exclusivity_band, collaboration_rhythm, offers_non_monetary, '
  'contact_role (the function of the contact person, never a coordinate), has_logo, '
  'badge_granted_at (ISO_UTC, the latest holding brand_verified badge), first_published_year (D106: '
  'the UTC year of first_published_at as an integer, NULL while never published) and the eight lists in the '
  'order of listColumn(); NULL for a profile not published. apps/api validates it and calls '
  'brandPublicViewOf(). NEVER the contact block nor the internal block. SECURITY INVOKER owned by '
  'influx_campaign_feed_definer, executed by its owner only.';

reset role;
revoke create on schema search from influx_campaign_feed_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_feed_definer', current_user);
end
$$;

-- 11. End-state assertions --------------------------------------------------------------------------

do $$
declare
  c_table  constant regclass := 'profiles.advertiser_profiles'::regclass;
  v_def    record;
  v_bad    text;
begin
  -- the column and its three constraints
  if not exists (select 1 from pg_catalog.pg_attribute a
                  where a.attrelid = c_table and a.attname = 'tagline' and not a.attisdropped
                    and not a.attnotnull and a.atttypid = 'text'::regtype) then
    raise exception 'profiles.advertiser_profiles.tagline is not a nullable text';
  end if;
  if (select count(*) from pg_catalog.pg_constraint c
       where c.conrelid = c_table and c.contype = 'c'
         and c.conname in ('advertiser_profiles_tagline_length', 'advertiser_profiles_tagline_not_blank',
                           'advertiser_profiles_tagline_printable')) <> 3 then
    raise exception 'the three constraints of the tagline are not there';
  end if;

  -- the seven moderated fields of the brand (file.md A4 + D106)
  if (select pg_catalog.array_agg(code order by code) from profiles.moderated_fields
       where profile_kind = 'advertiser' and is_active)
     is distinct from array['advertiser.brand_name', 'advertiser.contact_role', 'advertiser.logo',
                            'advertiser.presentation', 'advertiser.primary_sector',
                            'advertiser.tagline', 'advertiser.website_domain'] then
    raise exception 'profiles.moderated_fields does not hold the seven brand fields (D106)';
  end if;

  -- the rights on the tagline are those on the presentation, role by role, privilege by privilege
  select string_agg(r.rolname || ' ' || p, ', ' order by r.rolname, p) into v_bad
    from pg_catalog.pg_roles r,
         unnest(array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) p
   where (r.rolname like 'influx\_%' or r.rolname in ('anon', 'authenticated', 'service_role'))
     and pg_catalog.has_column_privilege(r.oid, c_table, 'tagline', p)
         is distinct from pg_catalog.has_column_privilege(r.oid, c_table, 'presentation', p);
  if v_bad is not null then
    raise exception 'rights on tagline differ from those on presentation: %', v_bad;
  end if;
  -- D106 (5): never to the leads; the year read by the owner of the public row
  if pg_catalog.has_column_privilege('influx_leads_definer', c_table, 'tagline', 'SELECT') then
    raise exception 'influx_leads_definer reads the tagline (06 RG79, D106)';
  end if;
  if not pg_catalog.has_column_privilege('influx_campaign_feed_definer', c_table, 'first_published_at',
                                         'SELECT')
     or pg_catalog.has_column_privilege('influx_campaign_feed_definer', c_table, 'first_published_at',
                                        'UPDATE') then
    raise exception 'influx_campaign_feed_definer must read first_published_at, and only read it';
  end if;
  if pg_catalog.pg_get_functiondef('leads.read_brand_profile_attributes(bigint, text)'::regprocedure)
       ~ 'tagline' then
    raise exception 'leads.read_brand_profile_attributes reads the tagline (06 RG79, D106)';
  end if;

  -- the eight functions: their owner, their mode, an empty search_path, their callers
  for v_def in
    select * from (values
      ('profiles.advertiser_review_token(uuid)', 'postgres', false,
       array['influx_moderation_definer']),
      ('profiles.submit_own_advertiser_profile()', 'influx_identity_definer', true,
       array['influx_advertiser']),
      ('profiles.submit_own_advertiser_revision(text, jsonb)', 'influx_identity_definer', true,
       array['influx_advertiser']),
      ('profiles.guard_advertiser_member_write()', 'postgres', false, array[]::text[]),
      ('profiles.publish_advertiser_review_entry(uuid, text, text)', 'influx_moderation_definer', true,
       array['influx_agent', 'influx_admin']),
      ('privacy.export_document(uuid, text[], jsonb)', 'influx_privacy_definer', false,
       array[]::text[]),
      ('privacy.execute_request(uuid, jsonb)', 'influx_privacy_definer', true, array['influx_privacy']),
      ('search.brand_public_row(uuid)', 'influx_campaign_feed_definer', false, array[]::text[])
    ) as d (fn, owner, definer, callers)
  loop
    if (select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
         where oid = v_def.fn::regprocedure) <> v_def.owner
       or (select prosecdef from pg_catalog.pg_proc where oid = v_def.fn::regprocedure)
            <> v_def.definer
       or (select proconfig from pg_catalog.pg_proc where oid = v_def.fn::regprocedure)
            is distinct from array['search_path=""'] then
      raise exception '% lost its owner, its mode or its search_path', v_def.fn;
    end if;
    select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
      into v_bad
      from pg_catalog.pg_proc p,
           pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
     where p.oid = v_def.fn::regprocedure
       and a.privilege_type = 'EXECUTE'
       and a.grantee <> p.proowner
       and (a.grantee = 0 or a.grantee::regrole::text <> all (v_def.callers));
    if v_bad is not null then
      raise exception '% executable by: %', v_def.fn, v_bad;
    end if;
  end loop;

  -- no definer role left usable nor with CREATE on its schema
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname in ('influx_identity_definer', 'influx_moderation_definer',
                         'influx_privacy_definer', 'influx_campaign_feed_definer')
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception 'a definer role left with a usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_identity_definer', 'profiles', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_moderation_definer', 'profiles', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_privacy_definer', 'privacy', 'CREATE')
     or pg_catalog.has_schema_privilege('influx_campaign_feed_definer', 'search', 'CREATE') then
    raise exception 'a definer role left with CREATE on its schema';
  end if;
end
$$;
