-- =============================================================================
-- 0348_search_audience_countries_list
-- -----------------------------------------------------------------------------
-- Lot 3bis / RUH, line R4b (jalons/ruh/recette-fondateur-4.md § Arbitrage R4a; D105; docs/mvp/10
-- F6, RG12, RG17; ruh-fiche.md invariants 2, 5). The main country of the audience a brand asks for
-- (F6.country) becomes a LIST, OR between its values (RG17), as F1 in 0346; one code alone, the form
-- before RUH-R4b (an address, a stored selection request, the identified view and the prefill of the
-- pilot, which keep ONE country until Lot 5), is still read, as a list of one. The share bands
-- (F6.shareBands) stay together with the country: they bear on the matching country, the one the
-- creator holds as main (two countries never mean "an audience in both", F7 stays closed).
--
-- Two functions are recreated at equal signature, mode (SECURITY INVOKER, empty search_path), owner
-- (influx_creator_search_definer) and EXECUTE (CREATE OR REPLACE run by the owner keeps them), their
-- comments rewritten, and nothing else:
--   search.check_creator_search_filters(jsonb)  (0346)  F6.country one code of two capitals, or a list
--       of 1 to 20 distinct such codes; an empty list, 21 codes, a duplicate, a lowercase code or a
--       non-string: 22023 DETAIL filters, as before; shareBands unchanged.
--   search.creator_candidates(text, uuid, jsonb, uuid)  (0346, its two modes)  main_audience_country
--       = any (<countries of F6>), both forms read; the share still tested on the same row; every
--       other clause unchanged.
-- Unchanged, and why: search.creator_order (0320, 0327) tests the PRESENCE of {F6, country} alone
-- (the reason audience_country_match carries the creator's own country); search.request_team_selection
-- (0325, 0338) stores the filters it checked through check_creator_search_filters; the prefill (0329)
-- and the supply alerts (0326) compare the whole value of F6, nothing else moves. k is untouched
-- (D38): an OR widens, below k the answer stays {state: too_narrow}, byte for byte.
--
-- RIGHTS (03 I-4, signalled): no GRANT of a table, a column nor a function, no policy, no role.
--
-- DEPLOYMENT: the former API refuses a list in F6.country (its contract read one code): nothing is
-- broken between this migration and the new apps/api; the contract, the API and the web ship in one
-- commit.
--
-- ROLLBACK (no data written): recreate the two functions as in 0346 (a selection request stored with
-- a list of countries would then be refused at its reading by the former contract: revert
-- packages/contracts and apps/api with it).
-- =============================================================================

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_creator_search_definer', current_user);
end
$$;
grant create on schema search to influx_creator_search_definer;
set role influx_creator_search_definer;

-- 1. The closed entry of the filters: F6.country one code or a list (D105) ------------------------------

create or replace function search.check_creator_search_filters(p_filters jsonb)
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  c_code   constant text := '^[A-Za-z0-9_]{1,64}$';
  v_key    text;
  v_value  jsonb;
  v_ok     boolean;
begin
  if p_filters is null or pg_catalog.jsonb_typeof(p_filters) is distinct from 'object'
     or pg_catalog.pg_column_size(p_filters) > 2000 then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'filters';
  end if;
  for v_key, v_value in select e.key, e.value from pg_catalog.jsonb_each(p_filters) e loop
    -- the base of the pilot, each facet open in table (RG11, RG12): an unknown code, a closed facet
    -- (F12 while D78 holds, a second wave) or one outside the base is refused, nothing written
    if v_key not in ('F1', 'F3', 'F4', 'F6', 'F8', 'F11', 'F17')
       or not exists (select 1 from search.facet_settings f
                       where f.facet_code = v_key and f.is_open and f.wave = 1) then
      raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'filters';
    end if;
    v_ok := true;
    if v_key = 'F1' and pg_catalog.jsonb_typeof(v_value) = 'string' then
      -- the main topic as one code, the form before D103, read as a list of one
      v_ok := (v_value #>> '{}') ~ c_code;
    elsif v_key = 'F6' then
      -- the main country of the audience and its share, together (RG17)
      if pg_catalog.jsonb_typeof(v_value) is distinct from 'object'
         or not (v_value ? 'country')
         or exists (select 1 from pg_catalog.jsonb_object_keys(v_value) k
                     where k not in ('country', 'shareBands')) then
        v_ok := false;
      elsif pg_catalog.jsonb_typeof(v_value -> 'country') = 'string' then
        -- the country as one code, the form before D105, read as a list of one
        v_ok := (v_value ->> 'country') ~ '^[A-Z]{2}$';
      elsif pg_catalog.jsonb_typeof(v_value -> 'country') = 'array' then
        -- a list of 1 to 20 distinct codes of two capitals (D105)
        if pg_catalog.jsonb_array_length(v_value -> 'country') not between 1 and 20 then
          v_ok := false;
        elsif exists (select 1 from pg_catalog.jsonb_array_elements(v_value -> 'country') x
                       where pg_catalog.jsonb_typeof(x) is distinct from 'string') then
          v_ok := false;
        elsif exists (select 1 from pg_catalog.jsonb_array_elements_text(v_value -> 'country') x
                       where not (x ~ '^[A-Z]{2}$'))
              or (select count(distinct x)
                    from pg_catalog.jsonb_array_elements_text(v_value -> 'country') x)
                 <> pg_catalog.jsonb_array_length(v_value -> 'country') then
          v_ok := false;
        end if;
      else
        v_ok := false;
      end if;
      if v_ok and v_value ? 'shareBands' then
        if pg_catalog.jsonb_typeof(v_value -> 'shareBands') is distinct from 'array'
           or pg_catalog.jsonb_array_length(v_value -> 'shareBands') not between 1 and 3 then
          v_ok := false;
        elsif exists (select 1 from pg_catalog.jsonb_array_elements(v_value -> 'shareBands') x
                       where pg_catalog.jsonb_typeof(x) is distinct from 'string') then
          v_ok := false;
        elsif exists (select 1 from pg_catalog.jsonb_array_elements_text(v_value -> 'shareBands') x
                       where x not in ('ge_80', '50_80', 'lt_50'))
              or (select count(distinct x)
                    from pg_catalog.jsonb_array_elements_text(v_value -> 'shareBands') x)
                 <> pg_catalog.jsonb_array_length(v_value -> 'shareBands') then
          v_ok := false;
        end if;
      end if;
    else
      -- F1 (D103), F3, F4, F8, F11, F17: a list of 1 to 20 codes, without duplicate (OR inside, RG17)
      if pg_catalog.jsonb_typeof(v_value) is distinct from 'array'
         or pg_catalog.jsonb_array_length(v_value) not between 1 and 20 then
        v_ok := false;
      elsif exists (select 1 from pg_catalog.jsonb_array_elements(v_value) x
                     where pg_catalog.jsonb_typeof(x) is distinct from 'string') then
        v_ok := false;
      elsif exists (select 1 from pg_catalog.jsonb_array_elements_text(v_value) x
                     where not (x ~ c_code)
                        or (v_key = 'F17' and x not in ('account_verified', 'audience_verified')))
            or (select count(distinct x) from pg_catalog.jsonb_array_elements_text(v_value) x)
               <> pg_catalog.jsonb_array_length(v_value) then
        v_ok := false;
      end if;
    end if;
    if not coalesce(v_ok, false) then
      raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'filters';
    end if;
  end loop;
end
$$;

comment on function search.check_creator_search_filters(jsonb) is
  'l3e/modele.md §3 (0319, 0346, 0348; EC-L3E-06-2, -4; D103, D105): the closed entry of the filters of a search. '
  'An object of 2 000 bytes at most whose keys are facets of the base OPEN in search.facet_settings '
  '(F1, F3, F4, F6, F8, F11, F17; F12 stays closed, D78): F1 one code (the form before D103) or a list '
  'of 1 to 20 codes without duplicate; F6 {country, shareBands?} (country one code of two capitals, the form before D105, or a list of 1 to 20 distinct such codes; 1 to 3 of '
  'ge_80, 50_80, lt_50); F3, F4, F8, F11, F17 lists of 1 to 20 codes without duplicate (F17: '
  'account_verified, audience_verified). 22023 DETAIL filters otherwise. SECURITY INVOKER owned by '
  'influx_creator_search_definer, executed by its owner and influx_agent_search_definer only.';

-- 2. THE engine: F6 any of its countries, in its two modes (D105) ------------------------------------------

create or replace function search.creator_candidates(
  p_mode                   text,
  p_advertiser_account_id  uuid,
  p_filters                jsonb,
  p_campaign_id            uuid)
returns table (
  creator_account_id  uuid,
  published_at        timestamptz
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_f1          text[];
  v_f3          text[];
  v_f4          text[];
  v_f6_countries text[];
  v_f6_shares   text[];
  v_f8          text[];
  v_f11         text[];
  v_f17         text[];
  v_g1          text[];
  v_g2          text[];
  v_g8          uuid[];
  v_g9_country  text;
  v_g9_regions  text[];
  v_g10         text[];
  v_sectors     text[];
begin
  -- one engine, two modes (RG4, RG71): the identified view runs under the owner of its door only,
  -- whose rights alone reach the columns of G (0328, modele -1)
  if p_mode = 'agent_identified' and current_user is distinct from 'influx_agent_search_definer' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'agent_identified';
  end if;
  if p_mode is null or p_mode not in ('advertiser_anonymous', 'agent_identified')
     or (p_mode = 'advertiser_anonymous' and p_advertiser_account_id is null)
     or p_filters is null then
    raise exception 'invalid_parameter' using errcode = 'invalid_parameter_value', detail = 'mode';
  end if;

  -- F1 a list (D103), or one code, the form before it, read as a list of one
  if pg_catalog.jsonb_typeof(p_filters -> 'F1') = 'array' then
    v_f1 := array(select x from pg_catalog.jsonb_array_elements_text(p_filters -> 'F1') x);
  elsif p_filters ->> 'F1' is not null then
    v_f1 := array[p_filters ->> 'F1'];
  end if;
  -- F6 countries: a list (D105), or one code, the form before it, read as a list of one
  if pg_catalog.jsonb_typeof(p_filters #> '{F6,country}') = 'array' then
    v_f6_countries := array(select x from pg_catalog.jsonb_array_elements_text(p_filters #> '{F6,country}') x);
  elsif p_filters #>> '{F6,country}' is not null then
    v_f6_countries := array[p_filters #>> '{F6,country}'];
  end if;
  if p_filters ? 'F3' then
    v_f3 := array(select x from pg_catalog.jsonb_array_elements_text(p_filters -> 'F3') x);
  end if;
  if p_filters ? 'F4' then
    v_f4 := array(select x from pg_catalog.jsonb_array_elements_text(p_filters -> 'F4') x);
  end if;
  if p_filters -> 'F6' ? 'shareBands' then
    v_f6_shares := array(select x from pg_catalog.jsonb_array_elements_text(
                                         p_filters #> '{F6,shareBands}') x);
  end if;
  if p_filters ? 'F8' then
    v_f8 := array(select x from pg_catalog.jsonb_array_elements_text(p_filters -> 'F8') x);
  end if;
  if p_filters ? 'F11' then
    v_f11 := array(select x from pg_catalog.jsonb_array_elements_text(p_filters -> 'F11') x);
  end if;
  if p_filters ? 'F17' then
    v_f17 := array(select x from pg_catalog.jsonb_array_elements_text(p_filters -> 'F17') x);
  end if;

  -- E6: the main sector of the brand, its secondary ones, the sector of its campaign of origin when
  -- that campaign is admitted (0322, L3ES-1: a draft's sector, which the brand writes, never counts);
  -- in the identified view the brand of the campaign, none without a campaign (modele §1)
  v_sectors := array(
    select a.primary_sector_code from profiles.advertiser_profiles a
     where a.account_id = p_advertiser_account_id and a.primary_sector_code is not null
    union
    select s.sector_code from profiles.advertiser_secondary_sectors s
     where s.account_id = p_advertiser_account_id
    union
    select c.sector_code from campaigns.campaigns c
     where search.is_admitted_campaign(p_advertiser_account_id, p_campaign_id)
       and c.id = p_campaign_id and c.advertiser_account_id = p_advertiser_account_id
       and c.sector_code is not null);

  if p_mode = 'agent_identified' then
    -- the facets of G (modele §2), already checked by search.check_identified_search_filters()
    if p_filters ? 'G1' then
      v_g1 := array(select x from pg_catalog.jsonb_array_elements_text(p_filters -> 'G1') x);
    end if;
    if p_filters ? 'G2' then
      v_g2 := array(select x from pg_catalog.jsonb_array_elements_text(p_filters -> 'G2') x);
    end if;
    if p_filters ? 'G8' then
      v_g8 := array(select x::uuid from pg_catalog.jsonb_array_elements_text(p_filters -> 'G8') x);
    end if;
    v_g9_country := p_filters #>> '{G9,country}';
    if p_filters -> 'G9' ? 'regions' then
      v_g9_regions := array(select x from pg_catalog.jsonb_array_elements_text(
                                            p_filters #> '{G9,regions}') x);
    end if;
    if p_filters ? 'G10' then
      v_g10 := array(select x from pg_catalog.jsonb_array_elements_text(p_filters -> 'G10') x);
    end if;

    -- the SECOND query (modele §1): five differences with the brand's, and they alone (RG71)
    return query
    select p.account_id, p.published_at
      from profiles.creator_public_profiles p
      join identity.accounts a on a.id = p.account_id
     -- E1 lifted (G2 filters the state); E2 (07 RG8), E3 (07 RG11, L2GS-8), E4 (D15) kept
     where p.is_searchable
       and a.status = 'active'
       and a.is_adult_attested
       -- E5 never excludes: the door flags the pair (RG71). E6 when a brand is known (v_sectors is
       -- empty without a campaign)
       and not exists (select 1 from profiles.creator_refused_sectors r
                         where r.account_id = p.account_id
                           and r.sector_code = any (v_sectors))
       -- G1 the declared status, G2 the state of the profile, G8 the agent in charge
       and (v_g1 is null or a.declared_status::text = any (v_g1))
       and (v_g2 is null or p.status::text = any (v_g2))
       and (v_g8 is null or a.owner_agent_id = any (v_g8))
       -- G9 the country of residence, and its regions when given
       and (v_g9_country is null
            or (p.residence_country_code::text = v_g9_country
                and (v_g9_regions is null or p.residence_region_code = any (v_g9_regions))))
       -- G10 the creator refuses at least one of these sectors
       and (v_g10 is null
            or exists (select 1 from profiles.creator_refused_sectors r
                        where r.account_id = p.account_id and r.sector_code = any (v_g10)))
       -- the facets of the base, exactly as the brand's (RG71: the same facets, the same bounds)
       and (v_f1 is null or p.primary_topic_code = any (v_f1))
       and (v_f6_countries is null
            or (p.main_audience_country::text = any (v_f6_countries)
                and (v_f6_shares is null or p.main_audience_share_band = any (v_f6_shares))))
       and ((v_f3 is null and v_f4 is null)
            or exists (select 1 from profiles.creator_public_networks n
                        where n.account_id = p.account_id
                          and n.listed_at is not null
                          and (v_f3 is null or n.network_code = any (v_f3))
                          and (v_f4 is null or n.audience_band = any (v_f4))))
       and (v_f8 is null
            or exists (select 1 from profiles.creator_publication_languages l
                        where l.account_id = p.account_id and l.language_code::text = any (v_f8)))
       and (v_f11 is null
            or exists (select 1 from profiles.creator_formats f
                        where f.account_id = p.account_id and f.format_code = any (v_f11)))
       and (v_f17 is null
            or exists (select 1 from profiles.creator_public_networks n
                         join verification.badges g
                           on g.account_id = n.account_id and g.social_account_id = n.social_account_id
                        where n.account_id = p.account_id
                          and n.listed_at is not null
                          and g.level::text = any (v_f17)
                          and g.state in ('active', 'to_refresh')));
    return;
  end if;

  return query
  select p.account_id, p.published_at
    from profiles.creator_public_profiles p
    join identity.accounts a on a.id = p.account_id
   -- E1, E2 (07 RG3, RG8)
   where p.status = 'published'
     and p.is_searchable
     -- E3 (07 RG11, L2GS-8), E4 (D15)
     and a.status = 'active'
     and a.is_adult_attested
     -- E5 (RG28): an active block of the pair, whoever posed it, silently (RG29, RG30)
     and not exists (select 1 from matching.party_blocks b
                       where b.advertiser_account_id = p_advertiser_account_id
                         and b.creator_account_id = p.account_id
                         and b.lifted_at is null)
     -- E6 (07 RG75, RG31): a sector of the brand or of its campaign the creator refuses, silently
     and not exists (select 1 from profiles.creator_refused_sectors r
                       where r.account_id = p.account_id
                         and r.sector_code = any (v_sectors))
     -- F1: the main topic, any of the codes asked (OR, D103)
     and (v_f1 is null or p.primary_topic_code = any (v_f1))
     -- F6: any of the countries asked (OR, D105) AND the share of the matching country, together (RG17)
     and (v_f6_countries is null
          or (p.main_audience_country::text = any (v_f6_countries)
              and (v_f6_shares is null or p.main_audience_share_band = any (v_f6_shares))))
     -- F3 and F4 on ONE listed line (RG17, CA9)
     and ((v_f3 is null and v_f4 is null)
          or exists (select 1 from profiles.creator_public_networks n
                      where n.account_id = p.account_id
                        and n.listed_at is not null
                        and (v_f3 is null or n.network_code = any (v_f3))
                        and (v_f4 is null or n.audience_band = any (v_f4))))
     -- F8: a language of publication
     and (v_f8 is null
          or exists (select 1 from profiles.creator_publication_languages l
                      where l.account_id = p.account_id and l.language_code::text = any (v_f8)))
     -- F11: a format offered
     and (v_f11 is null
          or exists (select 1 from profiles.creator_formats f
                      where f.account_id = p.account_id and f.format_code = any (v_f11)))
     -- F17: a holding badge of a listed line (EC-L3E-06-5)
     and (v_f17 is null
          or exists (select 1 from profiles.creator_public_networks n
                       join verification.badges g
                         on g.account_id = n.account_id and g.social_account_id = n.social_account_id
                      where n.account_id = p.account_id
                        and n.listed_at is not null
                        and g.level::text = any (v_f17)
                        and g.state in ('active', 'to_refresh')));
end
$$;

comment on function search.creator_candidates(text, uuid, jsonb, uuid) is
  'l3e/modele.md §1, §3, l3g/modele.md §1 (0319, 0322, 0328, 0346, 0348; 10 RG4, RG17, RG26 to RG31, RG71; '
  'D103, D105): THE engine of the creator search. advertiser_anonymous: the storefronts that pass E1 to E6 '
  '(published, searchable, account active, majority attested, no active block of the pair in either '
  'direction, no sector of the brand nor of its campaign of origin refused, that campaign counted only '
  'when search.is_admitted_campaign() admits it) and the filters already checked by '
  'search.check_creator_search_filters(): OR inside a facet, AND between them, F1 any of its codes (one '
  'code read as a list of one), F3 and F4 on one listed line, F6 any of its countries (one code read as a list of one) with the share together, F17 a '
  'holding badge of a listed line. An exclusion is silent: absent, never counted, its motive neither '
  'served nor journaled. agent_identified (a second query, run under influx_agent_search_definer only, '
  '42501 agent_identified otherwise): E1 lifted, E2 to E4 kept, E5 never excludes, E6 for the brand of '
  'the campaign (none without one), the same facets of the base plus G1, G2, G8, G9, G10 checked by '
  'search.check_identified_search_filters(). Returns the account and published_at (the order of 0320). '
  'SECURITY INVOKER owned by influx_creator_search_definer, executed by its owner and '
  'influx_agent_search_definer only.';

reset role;
revoke create on schema search from influx_creator_search_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_creator_search_definer', current_user);
end
$$;
