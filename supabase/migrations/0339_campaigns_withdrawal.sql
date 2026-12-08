-- =============================================================================
-- 0339_campaigns_withdrawal
-- -----------------------------------------------------------------------------
-- Lot 3bis / RUG fix-5 (jalons/rug/fix-5.md; D99, founder 2026-12-08: « Suppression = retrait
-- journalisé », reading (a) of the annex § Recette du fondateur (F1); 09 RG3 note, RG5; 04 §5.4;
-- 03 §3.3). The brand withdraws a draft, a refused or a submitted campaign that was never published:
-- the row stays, marked withdrawn with its author and its instant, and leaves every read of a member
-- and of an agent (queue 7 included); the register, the export and the erasure keep it. The
-- withdrawal is NOT a state: the six states of RG3 are unchanged. Signalled I-4 (03): a SECURITY
-- DEFINER door and its GRANTs, the policies of the brand, of agent and admin and of three doors, an
-- audit code.
--
-- 1. Code campaign.withdrawn (campaigns, campaign, info, exported): the brand's act, in its export.
-- 2. campaigns.campaigns + withdrawn_at, withdrawn_by_account_id (FK identity.accounts), together;
--    CHECK campaigns_withdrawn_never_published (a campaign once published closes, RG9).
-- 3. The freeze recreated from 0309: a withdrawn campaign is written by no influx_% role but the
--    erasure (55000 campaign_not_editable); the withdrawal is the brand's door's alone, moves no
--    state, and admits pending_review besides draft and rejected.
-- 4. The reads, the predicate withdrawn_at is null: influx_advertiser (the campaign, its entries);
--    influx_agent and influx_admin (the campaign, its entries, its interventions; the nine lists and
--    the snapshots follow the campaign through their own policies); influx_campaign_review_definer
--    (every door of queue 7 and of the record answers it as an unknown campaign); the two owners of
--    the creator search (never a campaign of origin). Unchanged: influx_campaign_feed_definer
--    (published only, which a withdrawn campaign never was, section 2), influx_privacy_definer (the
--    export and the erasure keep it), influx_leads_definer and influx_maintenance_definer.
-- 5. influx_campaign_definer: reads first_published_at and withdrawn_at, writes withdrawn_at and its
--    author (its update policy admits a withdrawn draft or rejected campaign), withdraws the open
--    entry of queue 7 of its caller's campaign and lifts its claim (a policy of its own);
--    lock_own_campaign() and submit_own_campaign() recreated at the same signature, a withdrawn
--    campaign unknown to them (42501).
-- 6. campaigns.withdraw_own_campaign(campaign) -> (withdrawn_at): SECURITY DEFINER owned by
--    influx_campaign_definer, EXECUTE for influx_advertiser only; no e-mail.
-- 7. End-state assertions.
--
-- Refusals of the door (the MESSAGE is the code, the DETAIL its precision): 42501 forbidden (an unknown
-- campaign, another brand's, one already withdrawn, outside an active advertiser: one answer, T14);
-- 55000 campaign_not_withdrawable (DETAIL the state: published, paused, closed, or the state of a
-- campaign once published).
--
-- EC-RUG-fix-5 (micro-gaps, the safest choice):
--   EC-RUG-fix-5-1  influx_campaign_definer keeps reading the withdrawn rows of its caller: a policy
--                   hiding them would refuse the withdrawal itself (an UPDATE with a WHERE checks the
--                   new row against the SELECT policies). Its doors refuse them one by one (42501).
--   EC-RUG-fix-5-2  The door locks the open entry first, then the campaign: the order of the decisions
--                   of 0308 and of the corrections of 0309 (EC-L3C-04-9), never a deadlock with them.
--   EC-RUG-fix-5-3  The register line carries {origin: brand, status: the state withdrawn}; no e-mail,
--                   no outbox line (the brand's own act, as its closure, 0309).
--   EC-RUG-fix-5-4  A second withdrawal answers 42501, never changed false: the campaign is unknown from
--                   the first one on (fix-5: after the withdrawal, 404 everywhere).
--   EC-RUG-fix-5-5  The export keeps the withdrawn campaign in advertiser_profile.campaigns, as before,
--                   and its line campaign.withdrawn in activity_log (instant, actor self): the export
--                   function is not recreated for one key.
--
-- ROLLBACK (before any campaign is withdrawn): drop function campaigns.withdraw_own_campaign(uuid);
-- recreate campaigns.guard_campaign_member_write(), campaigns.lock_own_campaign() and
-- campaigns.submit_own_campaign() as in 0309, 0309 and 0307; recreate the policies of sections 4 and
-- 5 as in 0303, 0307, 0308, 0309, 0313, 0319 and 0328; drop policy
-- campaign_review_entries_campaign_definer_withdraw; revoke the grants of section 5; alter table
-- campaigns.campaigns drop constraint campaigns_withdrawn_together, campaigns_withdrawn_never_published,
-- drop columns withdrawn_at, withdrawn_by_account_id; delete the code campaign.withdrawn (while no line
-- references it).
-- =============================================================================

-- 1. The code of the register (D99) ------------------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  -- D99, 09 RG3 note: the brand withdraws its campaign never published, its own act
  ('campaign.withdrawn', 'campaigns', 'campaign', 'info', 'exported')
on conflict (code) do nothing;

-- 2. The withdrawal on the campaign: its instant and its author, never a state (D99) ----------------

alter table campaigns.campaigns
  add column if not exists withdrawn_at             timestamptz,
  add column if not exists withdrawn_by_account_id  uuid references identity.accounts (id);

alter table campaigns.campaigns drop constraint if exists campaigns_withdrawn_together;
alter table campaigns.campaigns
  add constraint campaigns_withdrawn_together
  check ((withdrawn_at is null) = (withdrawn_by_account_id is null));

-- a campaign once published is never withdrawn (it closes, RG9); hence never visible to a creator
alter table campaigns.campaigns drop constraint if exists campaigns_withdrawn_never_published;
alter table campaigns.campaigns
  add constraint campaigns_withdrawn_never_published
  check (withdrawn_at is null or first_published_at is null);

comment on column campaigns.campaigns.withdrawn_at is
  'The withdrawal by the brand (D99, 0339): a draft, rejected or pending_review campaign never '
  'published, its state kept (09 RG3: six states, the withdrawal is not one). From it on, the '
  'campaign leaves every read of a member and of an agent (queue 7 included) and is written by '
  'nobody but the erasure; the register (campaign.withdrawn), the export and the erasure keep it. '
  'Written by campaigns.withdraw_own_campaign() only.';
comment on column campaigns.campaigns.withdrawn_by_account_id is
  'Who withdrew the campaign (D99, 0339): the account of the brand, with withdrawn_at.';

-- 3. The freeze, recreated from 0309 (D99) ------------------------------------------------------------
-- Two changes: a withdrawn campaign is written by no influx_% role but the erasure; the withdrawal
-- is the brand's door's alone, moves no state, and admits pending_review besides draft and rejected.
-- Every other line as in 0309.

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

  if tg_table_name = 'campaigns' then
    -- D99 (0339): a withdrawn campaign is written by nobody but the erasure
    if old.withdrawn_at is not null then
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
      -- the withdrawal of a submitted campaign, its state kept (0339)
      when 'influx_campaign_definer' then
        (v_status in ('draft', 'rejected') and v_next in (v_status, 'pending_review'))
        or (tg_table_name = 'campaigns'
            and ((v_status, v_next) in (('published', 'paused'), ('paused', 'published'),
                                        ('published', 'closed'), ('paused', 'closed'))))
        or (v_withdrawing and v_status = 'pending_review')
      -- INFLUX: the decisions (0308), the agent's passages and corrections (0309)
      when 'influx_campaign_review_definer' then
        (v_next = v_status and v_status in ('draft', 'rejected', 'pending_review'))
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

comment on function campaigns.guard_campaign_member_write() is
  'modele §7, L3BS-2 (0307, recreated by 0309 and 0339): BEFORE trigger on a campaign and its nine '
  'lists, a CLOSED list of roles: influx_advertiser (draft, rejected), influx_campaign_definer (the '
  'same, leaving them for pending_review only, the brand''s passages, and the withdrawal of a draft, '
  'rejected or pending_review campaign, its state kept), influx_campaign_review_definer (the agent''s '
  'passages; a write in draft, rejected, pending_review), influx_maintenance_definer (-> closed); a '
  'withdrawn campaign written by none of them (D99); influx_privacy_definer and the migration role '
  'free; anything else 55000 campaign_not_editable. SECURITY INVOKER.';

revoke all on function campaigns.guard_campaign_member_write()
  from public, anon, authenticated, service_role;

-- 4. The reads: a withdrawn campaign leaves those of a member and of an agent (D99) -----------------

-- 4.1 The brand: its campaigns but the withdrawn ones (the nine lists follow through their policies,
-- 0303), the entries of the campaigns it reads; it still updates only what it reads
drop policy if exists campaigns_member_select_own on campaigns.campaigns;
create policy campaigns_member_select_own on campaigns.campaigns
  for select to influx_advertiser
  using (advertiser_account_id = (select influx.current_account_id()) and withdrawn_at is null);

drop policy if exists campaigns_member_update_own on campaigns.campaigns;
create policy campaigns_member_update_own on campaigns.campaigns
  for update to influx_advertiser
  using (advertiser_account_id = (select influx.current_account_id()) and withdrawn_at is null)
  with check (advertiser_account_id = (select influx.current_account_id()));

drop policy if exists campaign_review_entries_member_select_own on campaigns.campaign_review_entries;
create policy campaign_review_entries_member_select_own on campaigns.campaign_review_entries
  for select to influx_advertiser
  using (advertiser_account_id = (select influx.current_account_id())
         and exists (select 1 from campaigns.campaigns c
                      where c.id = campaign_review_entries.campaign_id));

-- 4.2 Agent and admin (aal2, never their own account): the campaign but the withdrawn ones (the nine
-- lists and the snapshots follow through their policies, 0308), its entries (queue 7, its overview
-- and its history) and its interventions likewise
drop policy if exists campaigns_internal_select on campaigns.campaigns;
create policy campaigns_internal_select on campaigns.campaigns
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and advertiser_account_id is distinct from (select influx.current_account_id())
         and withdrawn_at is null);

drop policy if exists campaign_review_entries_internal_select on campaigns.campaign_review_entries;
create policy campaign_review_entries_internal_select on campaigns.campaign_review_entries
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and advertiser_account_id is distinct from (select influx.current_account_id())
         and exists (select 1 from campaigns.campaigns c
                      where c.id = campaign_review_entries.campaign_id));

drop policy if exists agent_interventions_internal_select on campaigns.agent_interventions;
create policy agent_interventions_internal_select on campaigns.agent_interventions
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2())
         and advertiser_account_id is distinct from (select influx.current_account_id())
         and exists (select 1 from campaigns.campaigns c
                      where c.id = agent_interventions.campaign_id));

-- 4.3 The owner of queue 7 and of the record: every door finds no withdrawn campaign (42501, as an
-- unknown one; the lists it corrects follow, 0309); its entries keep their policy (a withdrawn entry
-- is closed: a decision on it answers entry_closed, 0313)
drop policy if exists campaigns_campaign_review_definer_select on campaigns.campaigns;
create policy campaigns_campaign_review_definer_select on campaigns.campaigns
  for select to influx_campaign_review_definer
  using (advertiser_account_id is distinct from (select influx.current_account_id())
         and withdrawn_at is null);

drop policy if exists campaigns_campaign_review_definer_update on campaigns.campaigns;
create policy campaigns_campaign_review_definer_update on campaigns.campaigns
  for update to influx_campaign_review_definer
  using (advertiser_account_id is distinct from (select influx.current_account_id())
         and withdrawn_at is null)
  with check (advertiser_account_id is distinct from (select influx.current_account_id()));

-- 4.4 The creator search: a withdrawn campaign is the origin of no search, of the brand (0319, 0322)
-- nor of an agent (0328, 0329)
drop policy if exists campaigns_creator_search_definer_select on campaigns.campaigns;
create policy campaigns_creator_search_definer_select on campaigns.campaigns
  for select to influx_creator_search_definer
  using (advertiser_account_id = (select influx.current_account_id()) and withdrawn_at is null);

drop policy if exists campaigns_agent_search_definer_select on campaigns.campaigns;
create policy campaigns_agent_search_definer_select on campaigns.campaigns
  for select to influx_agent_search_definer
  using (erased_at is null and status in ('pending_review', 'published', 'paused', 'closed')
         and withdrawn_at is null);

-- 5. What influx_campaign_definer adds: the withdrawal (D99) ---------------------------------------

-- 5.1 The campaign: the first publication and the withdrawal read, the withdrawal written; its update
-- policy recreated from 0309 (the withdrawn draft or rejected campaign keeps its state)
grant select (first_published_at, withdrawn_at),
      update (withdrawn_at, withdrawn_by_account_id)
   on campaigns.campaigns to influx_campaign_definer;

drop policy if exists campaigns_campaign_definer_update on campaigns.campaigns;
create policy campaigns_campaign_definer_update on campaigns.campaigns
  for update to influx_campaign_definer
  using (advertiser_account_id = (select influx.current_account_id()))
  with check (advertiser_account_id = (select influx.current_account_id())
              and (status in ('pending_review', 'published', 'paused', 'closed')
                   or withdrawn_at is not null));

-- 5.2 The open entry of queue 7 of its caller's campaign: withdrawn, closed, its claim lifted
grant update (state, closed_at, claimed_by_account_id, claimed_at, claim_expires_at)
   on campaigns.campaign_review_entries to influx_campaign_definer;

drop policy if exists campaign_review_entries_campaign_definer_withdraw
  on campaigns.campaign_review_entries;
create policy campaign_review_entries_campaign_definer_withdraw on campaigns.campaign_review_entries
  for update to influx_campaign_definer
  using (advertiser_account_id = (select influx.current_account_id()) and state = 'open')
  with check (advertiser_account_id = (select influx.current_account_id())
              and state = 'withdrawn' and closed_at is not null
              and claimed_by_account_id is null);

-- 6. The brand's doors, as influx_campaign_definer ----------------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_definer', current_user);
end
$$;
grant create on schema campaigns to influx_campaign_definer;
set role influx_campaign_definer;

-- 6.1 The gate of the brand's passages, recreated from 0309: a withdrawn campaign is unknown (T14)
create or replace function campaigns.lock_own_campaign(p_campaign_id uuid)
returns table (
  status        text,
  pause_origin  text
)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- the account comes from the transaction context (03 P2), never a parameter
  v_account  uuid := influx.current_account_id();
  v_row      record;
begin
  if v_account is null
     or influx.current_account_role() is distinct from 'advertiser'
     or not exists (select 1 from identity.accounts a
                     where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  select c.status::text as status, c.pause_origin
    into v_row
    from campaigns.campaigns c
   where c.id = p_campaign_id and c.advertiser_account_id = v_account
     and c.withdrawn_at is null
     for update of c;
  -- unknown, another brand's or withdrawn (D99): one answer (T14)
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  return query select v_row.status, v_row.pause_origin;
end
$$;

comment on function campaigns.lock_own_campaign(uuid) is
  'The gate of the brand''s passages (0309, recreated by 0339): an active advertiser of the context, '
  'his own campaign not withdrawn FOR UPDATE; 42501 forbidden otherwise (T14). SECURITY INVOKER '
  'owned by influx_campaign_definer, no EXECUTE.';

-- 6.2 The submission door, recreated from 0307 at the same signature: a withdrawn campaign is
-- unknown (T14); every other line as in 0307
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
  select c.status::text, c.submitted_at, c.sector_code, c.title, c.starts_on, c.ends_on
    into v_status, v_at, v_sector, v_title, v_starts, v_ends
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
  -- RG5: published, paused and closed are left by INFLUX only
  if v_status not in ('draft', 'rejected') then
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
  '09 RG4, RG5, RG15, RG84, RG85, RG95, CA2, CA3, CA10, CA62 (0305, recreated by 0307 and 0339 at '
  'the same signature): the brand submits its draft or rejected campaign, never a withdrawn one '
  '(D99: unknown). The refusals of 0305 (42501 forbidden, 55000 campaign_not_submittable, '
  'profile_not_published, 23514 required_fields_missing, authorizations_declaration), then 55000 '
  'live_campaign_cap (DETAIL the campaigns to close) under the brand''s advisory lock; in ONE '
  'transaction, the declaration, pending_review, submitted_at, a new open entry of queue 7 '
  '(duplicate_of_campaign_id, RG95) and campaign.submitted. Already pending_review: nothing written, '
  'changed false. SECURITY DEFINER owned by influx_campaign_definer; EXECUTE for influx_advertiser '
  'only.';

-- 6.3 The withdrawal (D99; 09 RG3 note): a draft, a refused or a submitted campaign never published
create or replace function campaigns.withdraw_own_campaign(p_campaign_id uuid)
returns table (
  withdrawn_at  timestamptz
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
  v_row      record;
begin
  -- (1) an active advertiser (the gate of lock_own_campaign)
  if v_account is null
     or influx.current_account_role() is distinct from 'advertiser'
     or not exists (select 1 from identity.accounts a
                     where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- (2) EC-RUG-fix-5-2: the open entry of queue 7 first, then the campaign (the order of the
  -- decisions, 0308): a withdrawal waits for a decision in progress, or the decision for it
  perform 1
     from campaigns.campaign_review_entries e
    where e.campaign_id = p_campaign_id
      and e.advertiser_account_id = v_account
      and e.state = 'open'
      for update of e;

  -- (3) the campaign locked; unknown, another brand's or already withdrawn: one answer (T14,
  -- EC-RUG-fix-5-4)
  select c.status::text as status, c.first_published_at
    into v_row
    from campaigns.campaigns c
   where c.id = p_campaign_id
     and c.advertiser_account_id = v_account
     and c.withdrawn_at is null
     for update of c;
  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- (4) D99: a draft, a refused or a submitted campaign never published; a campaign once published
  -- is never withdrawn, it closes (RG9)
  if v_row.status not in ('draft', 'rejected', 'pending_review')
     or v_row.first_published_at is not null then
    raise exception 'campaign_not_withdrawable'
      using errcode = 'object_not_in_prerequisite_state', detail = v_row.status;
  end if;

  -- (5) a submitted campaign leaves the queue of the salesperson: its open entry withdrawn and
  -- closed, its claim lifted (a decision on it then answers entry_closed, 0313)
  update campaigns.campaign_review_entries e
     set state                 = 'withdrawn',
         closed_at             = pg_catalog.now(),
         claimed_by_account_id = null,
         claimed_at            = null,
         claim_expires_at      = null
   where e.campaign_id = p_campaign_id
     and e.advertiser_account_id = v_account
     and e.state = 'open';

  -- (6) the campaign withdrawn, its state kept (RG3: six states), its instant and its author
  update campaigns.campaigns c
     set withdrawn_at            = pg_catalog.now(),
         withdrawn_by_account_id = v_account
   where c.id = p_campaign_id;

  -- The register, in the transaction of the fact; last: the chain lock is held until COMMIT
  -- (04 §7.2). No e-mail (EC-RUG-fix-5-3)
  perform audit.append('campaign.withdrawn', 'campaign', p_campaign_id,
                       pg_catalog.jsonb_build_object('origin', 'brand', 'status', v_row.status));
  return query select pg_catalog.now();
end
$$;

comment on function campaigns.withdraw_own_campaign(uuid) is
  'D99, 09 RG3 note (0339): the brand withdraws its draft, rejected or pending_review campaign never '
  'published; the state kept, withdrawn_at and withdrawn_by_account_id written, the open entry of '
  'queue 7 withdrawn with its claim lifted, campaign.withdrawn {origin brand, status}; no e-mail. '
  'From it on, the campaign is unknown to every read of a member and of an agent. 42501 forbidden '
  '(unknown, another brand''s, already withdrawn: one answer, T14); 55000 campaign_not_withdrawable '
  '(DETAIL the state). SECURITY DEFINER owned by influx_campaign_definer; EXECUTE for '
  'influx_advertiser only.';

revoke all on function campaigns.withdraw_own_campaign(uuid)
  from public, anon, authenticated, service_role;
grant execute on function campaigns.withdraw_own_campaign(uuid) to influx_advertiser;

reset role;
revoke create on schema campaigns from influx_campaign_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_definer', current_user);
end
$$;

-- 7. End-state assertions ------------------------------------------------------------------------

do $$
declare
  v_bad  text;
begin
  -- the door: SECURITY DEFINER, its owner, an empty search_path, EXECUTE for the brand alone
  if not exists (select 1 from pg_catalog.pg_proc p
                  where p.oid = 'campaigns.withdraw_own_campaign(uuid)'::regprocedure
                    and p.prosecdef
                    and p.proowner = 'influx_campaign_definer'::regrole
                    and p.proconfig @> array['search_path=""']) then
    raise exception 'campaigns.withdraw_own_campaign() is not the SECURITY DEFINER door of 0339';
  end if;
  select string_agg(r.rolname, ', ' order by r.rolname) into v_bad
    from pg_catalog.pg_roles r
   where (r.rolname like 'influx\_%' or r.rolname in ('anon', 'authenticated', 'service_role'))
     and r.rolname not in ('influx_advertiser', 'influx_campaign_definer')
     and pg_catalog.has_function_privilege(r.oid, 'campaigns.withdraw_own_campaign(uuid)', 'EXECUTE');
  if v_bad is not null then
    raise exception 'a role beyond the brand executes the withdrawal: %', v_bad;
  end if;

  -- the withdrawal is written by its door's owner only
  select string_agg(r.rolname, ', ' order by r.rolname) into v_bad
    from pg_catalog.pg_roles r
   where r.rolname like 'influx\_%'
     and r.rolname <> 'influx_campaign_definer'
     and (pg_catalog.has_column_privilege(r.oid, 'campaigns.campaigns', 'withdrawn_at', 'UPDATE')
          or pg_catalog.has_column_privilege(r.oid, 'campaigns.campaigns', 'withdrawn_by_account_id',
                                             'UPDATE'));
  if v_bad is not null then
    raise exception 'a role beyond the withdrawal door writes it: %', v_bad;
  end if;

  -- the code, the two constraints
  if not exists (select 1 from audit.event_types
                  where code = 'campaign.withdrawn' and export_class = 'exported') then
    raise exception 'the code campaign.withdrawn is not loaded with its export_class';
  end if;
  if (select count(*) from pg_catalog.pg_constraint
       where conrelid = 'campaigns.campaigns'::regclass
         and conname in ('campaigns_withdrawn_together', 'campaigns_withdrawn_never_published')) <> 2 then
    raise exception 'the withdrawal of a campaign is not constrained';
  end if;

  -- TM5.6: the creator still reaches nothing of the schema campaigns
  if pg_catalog.has_schema_privilege('influx_creator', 'campaigns', 'USAGE') then
    raise exception 'influx_creator reaches the schema campaigns (TM5.6)';
  end if;

  -- the owner left without a usable member nor CREATE
  if exists (select 1 from pg_catalog.pg_auth_members m
              where m.roleid = 'influx_campaign_definer'::regrole
                and (m.inherit_option or m.set_option))
     or pg_catalog.has_schema_privilege('influx_campaign_definer', 'campaigns', 'CREATE') then
    raise exception 'influx_campaign_definer left with a member or CREATE';
  end if;
end
$$;
