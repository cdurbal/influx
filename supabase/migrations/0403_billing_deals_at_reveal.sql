-- =============================================================================
-- 0403_billing_deals_at_reveal
-- -----------------------------------------------------------------------------
-- Lot 4 / L4A, line 03 (jalons/l4a/03.md; jalons/l4a/modele.md, which PREVAILS for every name;
-- 04 §5.9 « billing.deals », « deal_field_changes », « cancellation_reasons »,
-- « non_monetary_reasons », §10.7; 14 RG12 to RG23, RG75 to RG78, E1 to E10; 01 §6; 03 C(31)).
-- The deal, born OPEN and EMPTY in the transaction of the reveal (matching.reveal_identity(), 0408):
-- its three lists of reasons, its transitions, its per-state constraints and its journal of field
-- changes. The product (pipeline screens, entry of the amounts, receipts) comes with Lot 5.
-- Signalled I-4 (03): grants by column to influx_intro_owner, policies, one SECURITY DEFINER trigger
-- owned by influx_intro_owner, a foreign key on backoffice.ownership_assignments, a unique key added
-- to matching.introductions.
--
-- 1. Four types: billing.deal_state (04 §5.9, corrected by 14 E5, E6), billing.commission_payer
--    (14 E8), billing.tax_basis (14 E7), billing.estimate_confidence (14 E9), and
--    billing.contract_channel (04 §5.9).
-- 2. billing.lost_reasons (14 RG22, twelve codes), billing.cancellation_reasons (14 RG22, seven
--    codes), billing.non_monetary_reasons (04 §5.9, 14 E4, four codes): codes and label keys only.
-- 3. billing.deal_state_transitions (14 RG12): the eighteen legal state changes, the reversals
--    among them, each reversal with a written reason.
-- 4. billing.deals (04 §5.9): one per introduction, born open with nothing but its introduction,
--    its owner and the instant of the reveal; every financial constraint declarative, every
--    mandatory field PER STATE (none applies to open); entered amounts in minor units, never derived.
-- 5. Three triggers on billing.deals: the birth, the immutables and the kept row (invoker); the
--    transitions, their reasons and the currency frozen after the signature (invoker); the journal
--    of the field changes (SECURITY DEFINER, owner influx_intro_owner, NO EXECUTE for anyone).
-- 6. billing.deal_field_changes (04 §5.9, 14 RG75, RG77): append-only, written by the trigger alone,
--    a reason of ten characters at least on a financial field (14 E3).
-- 7. The indexes of 04 §10.7; the foreign key deal_id of backoffice.ownership_assignments (0008).
--
-- RIGHTS (03 I-4, signalled): RLS enabled and forced on the six tables, a RESTRICTIVE policy refuses
-- every row to influx_advertiser and influx_creator; NO member right at all; influx_agent and
-- influx_admin read in aal2 the deals, their journal and the three lists, write nothing (D50: the
-- responsible and the admin write from Lot 5); nothing on the transitions; influx_intro_owner:
-- USAGE on billing, INSERT (introduction_id, owner_agent_id, revealed_at) on billing.deals and INSERT
-- on the journal columns, with their policies, nothing else. Nothing on billing.commission_rates,
-- which stays EMPTY (CLAUDE.md §2, T16.3): no rate, no function that computes, no derived amount.
--
-- Not here: billing.commission_receipts and the derived total (Lot 5), the reassignment of a deal
-- (0410), the creation of the deal in the reveal (0408), the pipeline writer (Lot 5).
--
-- EC-L4A-03 (micro-gaps, the safest choice):
--   EC-L4A-03-1  amount_tax_basis of 04 is named negotiated_tax_basis: T16.5 reads every column
--                named *amount* as an amount (bigint), and no guard of T16 is loosened.
--   EC-L4A-03-2  the cancellation codes are those of 14 RG22 (the specification of the pipeline),
--                not the older list of 04 §5.9.
--   EC-L4A-03-3  the pair (introduction_id, revealed_at) references matching.introductions
--                (id, identity_revealed_at), a unique key added here: a deal exists only for a
--                revealed introduction, at the instant of its reveal (declarative, R7).
--   EC-L4A-03-4  owner_is_internal, generated true, carries the composite key that restricts the
--                owner to an internal account (pattern of 0008).
--   EC-L4A-03-5  the fields of a state stay mandatory in the states that follow it (signed,
--                invoiced, received, cancelled keep the signed set); the payer is part of it
--                (14 RG12); the tax bases are known (not inconnue) once signed (04 §5.9 comment).
--   EC-L4A-03-6  every reversal of 14 RG12 requires a written reason (ten characters), given with
--                the transaction-local setting influx.deal_change_reason, which the journal clears.
--   EC-L4A-03-7  a currency is required by the estimate of a deal concluded outside INFLUXX too.
--   EC-L4A-03-8  the journal is not flagged appendOnly in test-kit/rights (T3.1 lists the tables of
--                Lots 0 to 2): its append-only guard is proven by db-tests/billing-deals.test.ts.
--   EC-L4A-03-9  the birth rule and the kept row bind the roles influx_% only (fixtures, rollback);
--                the immutables, the transitions and the frozen currency bind every role.
--
-- ROLLBACK (before any deal exists): alter table backoffice.ownership_assignments drop constraint
-- ownership_assignments_deal_fk; drop table billing.deal_field_changes, billing.deals,
-- billing.deal_state_transitions, billing.non_monetary_reasons, billing.cancellation_reasons,
-- billing.lost_reasons; drop function billing.guard_deal_write(), billing.assert_deal_transition(),
-- billing.journal_deal_field_changes(); drop type billing.contract_channel,
-- billing.estimate_confidence, billing.tax_basis, billing.commission_payer, billing.deal_state;
-- alter table matching.introductions drop constraint introductions_reveal_key; revoke usage on
-- schema billing from influx_agent, influx_intro_owner.
-- =============================================================================

-- 1. Types (04 §5.9) -----------------------------------------------------------------------------

do $$ begin
  create type billing.deal_state as enum
    ('open', 'negotiating', 'contract_sent', 'signed', 'commission_invoiced',
     'commission_received', 'lost', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type billing.commission_payer as enum ('advertiser', 'creator', 'both');
exception when duplicate_object then null; end $$;

do $$ begin
  create type billing.tax_basis as enum ('hors_taxes', 'taxes_comprises', 'inconnue');
exception when duplicate_object then null; end $$;

do $$ begin
  create type billing.estimate_confidence as enum ('faible', 'moyenne', 'elevee');
exception when duplicate_object then null; end $$;

do $$ begin
  create type billing.contract_channel as enum ('email', 'docusign', 'in_person', 'other');
exception when duplicate_object then null; end $$;

-- 2. The three lists (14 RG22, 14 E4) -----------------------------------------------------------

create table if not exists billing.lost_reasons (
  code              text      not null primary key,
  label_key         text      not null unique,
  requires_comment  boolean   not null default false,
  sort_order        smallint  not null unique,
  is_active         boolean   not null default true,

  constraint lost_reasons_code check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint lost_reasons_label_key check (label_key = 'reason.dealLost.' || code),
  constraint lost_reasons_sort_order check (sort_order > 0)
);

comment on table billing.lost_reasons is
  '0403 (14 RG22): the closed list of the reasons a deal is lost; conclu_hors_influx measures the '
  'circumvention (14 RG89), autre requires an internal comment. R8: keys only.';

insert into billing.lost_reasons (code, label_key, requires_comment, sort_order) values
  ('budget_insuffisant', 'reason.dealLost.budget_insuffisant', false, 1),
  ('delai_incompatible', 'reason.dealLost.delai_incompatible', false, 2),
  ('createur_indisponible', 'reason.dealLost.createur_indisponible', false, 3),
  ('marque_desistee', 'reason.dealLost.marque_desistee', false, 4),
  ('createur_desiste', 'reason.dealLost.createur_desiste', false, 5),
  ('desaccord_conditions', 'reason.dealLost.desaccord_conditions', false, 6),
  ('campagne_annulee', 'reason.dealLost.campagne_annulee', false, 7),
  ('concurrent_choisi', 'reason.dealLost.concurrent_choisi', false, 8),
  ('conclu_hors_influx', 'reason.dealLost.conclu_hors_influx', false, 9),
  ('sans_reponse', 'reason.dealLost.sans_reponse', false, 10),
  ('ouverture_erronee', 'reason.dealLost.ouverture_erronee', false, 11),
  ('autre', 'reason.dealLost.autre', true, 12)
on conflict (code) do nothing;

create table if not exists billing.cancellation_reasons (
  code                     text      not null primary key,
  label_key                text      not null unique,
  applies_after_signature  boolean   not null default true,
  requires_comment         boolean   not null default false,
  sort_order               smallint  not null unique,
  is_active                boolean   not null default true,

  constraint cancellation_reasons_code check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint cancellation_reasons_label_key
    check (label_key = 'reason.dealCancellation.' || code),
  constraint cancellation_reasons_sort_order check (sort_order > 0)
);

comment on table billing.cancellation_reasons is
  '0403 (14 RG22, E5; EC-L4A-03-2): why a signed deal is cancelled; distinct from the lost '
  'reasons, a cancellation is not a commercial failure. R8: keys only.';

insert into billing.cancellation_reasons (code, label_key, requires_comment, sort_order) values
  ('campagne_non_livree', 'reason.dealCancellation.campagne_non_livree', false, 1),
  ('livrable_refuse', 'reason.dealCancellation.livrable_refuse', false, 2),
  ('rupture_marque', 'reason.dealCancellation.rupture_marque', false, 3),
  ('rupture_createur', 'reason.dealCancellation.rupture_createur', false, 4),
  ('litige_resolu_en_annulation', 'reason.dealCancellation.litige_resolu_en_annulation', false, 5),
  ('erreur_de_saisie', 'reason.dealCancellation.erreur_de_saisie', false, 6),
  ('autre', 'reason.dealCancellation.autre', true, 7)
on conflict (code) do nothing;

create table if not exists billing.non_monetary_reasons (
  code              text      not null primary key,
  label_key         text      not null unique,
  requires_comment  boolean   not null default false,
  sort_order        smallint  not null unique,
  is_active         boolean   not null default true,

  constraint non_monetary_reasons_code check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint non_monetary_reasons_label_key
    check (label_key = 'reason.dealNonMonetary.' || code),
  constraint non_monetary_reasons_sort_order check (sort_order > 0)
);

comment on table billing.non_monetary_reasons is
  '0403 (04 §5.9, 14 E4): why a collaboration has a zero amount (product, visibility, test); a '
  'zero without its reason is refused. A zero deal yields no commission. R8: keys only.';

insert into billing.non_monetary_reasons (code, label_key, requires_comment, sort_order) values
  ('dotation_produit', 'reason.dealNonMonetary.dotation_produit', false, 1),
  ('echange_de_visibilite', 'reason.dealNonMonetary.echange_de_visibilite', false, 2),
  ('collaboration_test', 'reason.dealNonMonetary.collaboration_test', false, 3),
  ('other', 'reason.dealNonMonetary.other', true, 4)
on conflict (code) do nothing;

-- 3. The legal transitions (14 RG12) ----------------------------------------------------------------

create table if not exists billing.deal_state_transitions (
  from_state       billing.deal_state  not null,
  to_state         billing.deal_state  not null,
  allowed_actor    text                not null,
  requires_reason  boolean             not null,
  is_active        boolean             not null default true,

  constraint deal_state_transitions_pkey primary key (from_state, to_state),
  constraint deal_state_transitions_change check (to_state <> from_state),
  constraint deal_state_transitions_actor check (allowed_actor in ('owner_or_admin', 'admin')),
  -- 14 RG12: cancelled is terminal
  constraint deal_state_transitions_terminal check (from_state <> 'cancelled')
);

comment on table billing.deal_state_transitions is
  '0403 (14 RG12, 04 §5.9): the only legal state changes of a deal, read by the trigger '
  'billing.assert_deal_transition(); the actor is checked by the writer (Lot 5); a reason (ten '
  'characters) is required by every reversal (EC-L4A-03-6). No execution role reads it.';

insert into billing.deal_state_transitions
  (from_state, to_state, allowed_actor, requires_reason)
values
  ('open', 'negotiating', 'owner_or_admin', false),
  ('negotiating', 'open', 'admin', true),
  ('open', 'lost', 'owner_or_admin', false),
  ('negotiating', 'lost', 'owner_or_admin', false),
  ('negotiating', 'contract_sent', 'owner_or_admin', false),
  ('contract_sent', 'negotiating', 'owner_or_admin', true),
  ('negotiating', 'signed', 'owner_or_admin', false),
  ('contract_sent', 'signed', 'owner_or_admin', false),
  ('signed', 'negotiating', 'admin', true),
  ('contract_sent', 'lost', 'owner_or_admin', false),
  ('signed', 'commission_invoiced', 'owner_or_admin', false),
  ('commission_invoiced', 'signed', 'admin', true),
  ('signed', 'commission_received', 'owner_or_admin', false),
  ('commission_invoiced', 'commission_received', 'owner_or_admin', false),
  ('signed', 'cancelled', 'admin', false),
  ('commission_invoiced', 'cancelled', 'admin', false),
  ('commission_received', 'cancelled', 'admin', false),
  ('lost', 'negotiating', 'owner_or_admin', true)
on conflict on constraint deal_state_transitions_pkey do nothing;

-- 4. The deal (04 §5.9) -----------------------------------------------------------------------------

-- EC-L4A-03-3: the pair a deal copies from its introduction, write-once there (0401)
do $$
begin
  if not exists (select 1 from pg_catalog.pg_constraint
                  where conname = 'introductions_reveal_key'
                    and conrelid = 'matching.introductions'::regclass) then
    alter table matching.introductions
      add constraint introductions_reveal_key unique (id, identity_revealed_at);
  end if;
end
$$;

create table if not exists billing.deals (
  id                               uuid         not null default gen_random_uuid() primary key,
  introduction_id                  uuid         not null,
  owner_agent_id                   uuid         not null,
  owner_is_internal                boolean      not null generated always as (true) stored,
  state                            billing.deal_state not null default 'open',
  revealed_at                      timestamptz  not null,
  currency                         char(3)      references reference.currencies (code),
  negotiated_amount_minor          bigint,
  non_monetary_reason_code         text         references billing.non_monetary_reasons (code),
  agreed_commission_amount_minor   bigint,
  agreed_commission_note           text,
  commission_payer                 billing.commission_payer,
  advertiser_share_amount_minor    bigint,
  creator_share_amount_minor       bigint,
  negotiated_tax_basis             billing.tax_basis,
  commission_tax_basis             billing.tax_basis,
  contract_sent_at                 timestamptz,
  contract_sent_channel            billing.contract_channel,
  signed_at                        timestamptz,
  commission_invoiced_at           timestamptz,
  commission_invoice_ref           text,
  commission_received_total_minor  bigint,
  commission_last_receipt_on       date,
  commission_variance_note         text,
  lost_reason_code                 text         references billing.lost_reasons (code),
  lost_at                          timestamptz,
  cancellation_reason_code         text         references billing.cancellation_reasons (code),
  cancelled_at                     timestamptz,
  stalled_since                    timestamptz,
  disputed_since                   timestamptz,
  disputed_note                    text,
  disputed_resolved_at             timestamptz,
  estimated_external_amount_minor  bigint,
  estimated_confidence             billing.estimate_confidence,
  estimated_source                 text,
  created_at                       timestamptz  not null default now(),
  updated_at                       timestamptz  not null default now(),

  -- 04 §5.9: no orphan deal, one per introduction, born at the instant of the reveal
  constraint deals_introduction_key unique (introduction_id),
  constraint deals_introduction_revealed_fk
    foreign key (introduction_id, revealed_at)
    references matching.introductions (id, identity_revealed_at),
  -- EC-L4A-03-4: the owner is an internal account, declaratively
  constraint deals_owner_is_internal_fk
    foreign key (owner_agent_id, owner_is_internal)
    references identity.account_roles (account_id, is_internal),

  -- entered amounts, in minor units, never negative (04 §5.9, 14 E4: zero allowed)
  constraint deals_amounts_not_negative
    check (coalesce(negotiated_amount_minor, 0) >= 0
           and coalesce(agreed_commission_amount_minor, 0) >= 0
           and coalesce(advertiser_share_amount_minor, 0) >= 0
           and coalesce(creator_share_amount_minor, 0) >= 0
           and coalesce(commission_received_total_minor, 0) >= 0
           and coalesce(estimated_external_amount_minor, 0) >= 0),
  -- EC-L4A-03-7: an amount is never without its currency
  constraint deals_amount_needs_currency
    check (num_nonnulls(negotiated_amount_minor, agreed_commission_amount_minor,
                        advertiser_share_amount_minor, creator_share_amount_minor,
                        estimated_external_amount_minor) = 0
           or currency is not null),
  constraint deals_commission_within_amount
    check (agreed_commission_amount_minor is null
           or negotiated_amount_minor is null
           or agreed_commission_amount_minor <= negotiated_amount_minor),
  -- 14 E8: the two ENTERED shares make the agreed commission. An addition, never a rate.
  constraint deals_shares_sum_to_commission
    check (num_nonnulls(advertiser_share_amount_minor, creator_share_amount_minor) = 0
           or agreed_commission_amount_minor is null
           or coalesce(advertiser_share_amount_minor, 0)
            + coalesce(creator_share_amount_minor, 0) = agreed_commission_amount_minor),
  constraint deals_payer_matches_shares
    check (commission_payer is null
           or (commission_payer = 'advertiser' and coalesce(creator_share_amount_minor, 0) = 0)
           or (commission_payer = 'creator' and coalesce(advertiser_share_amount_minor, 0) = 0)
           or commission_payer = 'both'),
  -- 14 E1, E2: the received total is a derived sum (Lot 5); only an overpayment needs a note
  constraint deals_received_within_agreed
    check (commission_received_total_minor is null
           or agreed_commission_amount_minor is null
           or commission_received_total_minor <= agreed_commission_amount_minor
           or commission_variance_note is not null),
  -- 14 E4: a zero amount is a non-monetary consideration, and it says which
  constraint deals_zero_amount_needs_reason
    check (negotiated_amount_minor is null
           or negotiated_amount_minor > 0
           or non_monetary_reason_code is not null),
  -- 14 E9: the estimate of a collaboration concluded outside INFLUXX lives with its lost reason
  constraint deals_estimate_requires_lost_reason
    check (estimated_external_amount_minor is null
           or (coalesce(lost_reason_code = 'conclu_hors_influx', false)
               and estimated_confidence is not null
               and estimated_source is not null)),
  constraint deals_signed_after_reveal
    check (signed_at is null or signed_at >= revealed_at),
  constraint deals_chronology
    check (coalesce(commission_invoiced_at, 'infinity') >= coalesce(signed_at, '-infinity')),
  -- 14 E6: dispute and stall are ATTRIBUTES, with their own chronology
  constraint deals_dispute_chronology
    check (disputed_resolved_at is null
           or (disputed_since is not null and disputed_resolved_at >= disputed_since)),
  constraint deals_texts
    check ((agreed_commission_note is null or length(btrim(agreed_commission_note)) between 1 and 1000)
       and (commission_invoice_ref is null or length(btrim(commission_invoice_ref)) between 1 and 200)
       and (commission_variance_note is null
            or length(btrim(commission_variance_note)) between 1 and 1000)
       and (disputed_note is null or length(btrim(disputed_note)) between 1 and 1000)
       and (estimated_source is null or length(btrim(estimated_source)) between 1 and 1000)),

  -- the mandatory fields PER STATE (01 §6.1, 14 RG12, EC-L4A-03-5): none applies to open
  constraint deals_amount_from_negotiating
    check (state in ('open', 'lost')
           or (negotiated_amount_minor is not null and currency is not null)),
  constraint deals_contract_sent_requires_channel
    check (state <> 'contract_sent'
           or (contract_sent_at is not null and contract_sent_channel is not null)),
  -- 14 RG14, E7: never signed without the agreed commission, the two tax bases and the payer
  constraint deals_signed_requires_commission
    check (state not in ('signed', 'commission_invoiced', 'commission_received', 'cancelled')
           or (signed_at is not null and negotiated_amount_minor is not null
               and currency is not null and agreed_commission_amount_minor is not null
               and commission_payer is not null
               and negotiated_tax_basis is not null and negotiated_tax_basis <> 'inconnue'
               and commission_tax_basis is not null and commission_tax_basis <> 'inconnue')),
  constraint deals_invoiced_requires_reference
    check (state <> 'commission_invoiced'
           or (commission_invoiced_at is not null and commission_invoice_ref is not null)),
  constraint deals_received_requires_receipt
    check (state <> 'commission_received'
           or (commission_received_total_minor is not null
               and commission_last_receipt_on is not null)),
  constraint deals_lost_requires_reason
    check (state <> 'lost' or (lost_reason_code is not null and lost_at is not null)),
  -- 14 E5: the cancellation has its own list of reasons
  constraint deals_cancelled_requires_reason
    check (state <> 'cancelled' or (cancellation_reason_code is not null and cancelled_at is not null))
);

comment on table billing.deals is
  '0403 (04 §5.9, 14): the commercial pipeline of one revealed introduction. Born OPEN and EMPTY in '
  'the transaction of the reveal (influx_intro_owner, 0408): its introduction, its owner and the '
  'instant of the reveal, nothing else. Amounts ENTERED by the salesperson in minor units, never '
  'derived from a rate (CLAUDE.md §2, D48); the creator net is a subtraction at reading, never a '
  'column. Agents and admins read it in aal2; members read nothing; kept 10 years, never deleted.';
comment on column billing.deals.revealed_at is
  'Copy of matching.introductions.identity_revealed_at (R7), held by the composite foreign key: the '
  'chronology of the signature is declarative.';
comment on column billing.deals.owner_is_internal is
  'Always true. Only exists to carry the composite key that restricts owner_agent_id to an agent or '
  'admin account (0008 pattern).';
comment on column billing.deals.agreed_commission_note is
  'Free text of the salesperson, never a value read by the code (CLAUDE.md §2).';
comment on column billing.deals.negotiated_tax_basis is
  '04 §5.9 amount_tax_basis, renamed (EC-L4A-03-1): the tax basis of the amount of the '
  'collaboration, ENTERED, never deduced; inconnue allowed before the signature, refused after.';
comment on column billing.deals.commission_received_total_minor is
  'DERIVED SUM of the receipts (Lot 5): an addition of minor units, no rate, no rounding.';
comment on column billing.deals.commission_variance_note is
  '14 E2: required by an overpayment only (received total above the agreed commission).';
comment on column billing.deals.estimated_external_amount_minor is
  '14 E9: the estimated amount of a COLLABORATION concluded outside INFLUXX, never of a commission.';

-- 4.1 Indexes (04 §10.7)
create index if not exists deals_open_idx
  on billing.deals (revealed_at) where state = 'open';
create index if not exists deals_owner_state_idx
  on billing.deals (owner_agent_id, state);
create index if not exists deals_signed_not_invoiced_idx
  on billing.deals (state, signed_at) where state = 'signed' and commission_invoiced_at is null;
create index if not exists deals_invoiced_outstanding_idx
  on billing.deals (commission_invoiced_at)
  where commission_invoiced_at is not null
    and (commission_received_total_minor is null
         or commission_received_total_minor < agreed_commission_amount_minor);
create index if not exists deals_signed_without_invoice_ref_idx
  on billing.deals (signed_at) where state = 'signed' and commission_invoice_ref is null;
create index if not exists deals_concluded_outside_idx
  on billing.deals (lost_at) where lost_reason_code = 'conclu_hors_influx';
create index if not exists deals_open_without_amount_idx
  on billing.deals (revealed_at) where state = 'open' and negotiated_amount_minor is null;

-- 5. The journal of the field changes (04 §5.9, 14 RG75, RG77, E3) ------------------------------

create table if not exists billing.deal_field_changes (
  id                     bigint       generated always as identity primary key,
  deal_id                uuid         not null references billing.deals (id),
  field_name             text         not null,
  old_value              text,
  new_value              text,
  changed_by_account_id  uuid         not null references identity.accounts (id),
  changed_at             timestamptz  not null default now(),
  is_financial_field     boolean      not null generated always as (field_name in (
      'negotiated_amount_minor', 'agreed_commission_amount_minor',
      'advertiser_share_amount_minor', 'creator_share_amount_minor',
      'currency', 'negotiated_tax_basis', 'commission_tax_basis',
      'commission_payer', 'signed_at', 'commission_invoiced_at')) stored,
  reason                 text,

  constraint deal_field_changes_field_name check (field_name ~ '^[a-z][a-z_]{1,62}$'),
  constraint deal_field_changes_reason_length check (reason is null or length(reason) <= 1000),
  -- 14 E3: a financial field never changes without saying why
  constraint deal_field_changes_financial_needs_reason
    check (not is_financial_field or length(btrim(coalesce(reason, ''))) >= 10)
);

comment on table billing.deal_field_changes is
  '0403 (04 §5.9, 14 RG75, RG77): every change of a field of a deal: who, when, old and new value, '
  'why. Written by the trigger billing.journal_deal_field_changes() alone; append-only, no '
  'updated_at (immutable by construction), kept 10 years. Agents and admins read it in aal2.';
comment on column billing.deal_field_changes.is_financial_field is
  'GENERATED: the list of the financial fields lives in the definition, not in the code; a trigger '
  'that forgot a field could not bypass the constraint (14 E3).';
comment on column billing.deal_field_changes.reason is
  'Optional on a non-financial field, REQUIRED (ten characters at least) on the amounts, the '
  'currency, the shares, the tax bases, the payer and the dates of signature and invoicing.';

create index if not exists deal_field_changes_deal_idx
  on billing.deal_field_changes (deal_id, changed_at);

drop trigger if exists deal_field_changes_append_only on billing.deal_field_changes;
create trigger deal_field_changes_append_only
  before update or delete on billing.deal_field_changes
  for each row execute function influx.assert_append_only();

drop trigger if exists deal_field_changes_no_truncate on billing.deal_field_changes;
create trigger deal_field_changes_no_truncate
  before truncate on billing.deal_field_changes
  for each statement execute function influx.assert_append_only();

-- 6. The triggers of the deal -------------------------------------------------------------------------

-- 6.1 The birth, the immutables, the kept row (EC-L4A-03-9)
create or replace function billing.guard_deal_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    -- 14 RG76: no physical deletion, ever
    if current_user like 'influx\_%' then
      raise exception 'deal_kept'
        using errcode = 'object_not_in_prerequisite_state', detail = 'deal_kept';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    -- 04 §5.9: a door gives birth to an open deal, empty, dated by the base
    if current_user like 'influx\_%' then
      new.created_at := pg_catalog.now();
      new.updated_at := new.created_at;
      if new.state is distinct from 'open'::billing.deal_state
         or num_nonnulls(new.currency, new.negotiated_amount_minor, new.non_monetary_reason_code,
                         new.agreed_commission_amount_minor, new.agreed_commission_note,
                         new.commission_payer, new.advertiser_share_amount_minor,
                         new.creator_share_amount_minor, new.negotiated_tax_basis,
                         new.commission_tax_basis, new.contract_sent_at,
                         new.contract_sent_channel, new.signed_at, new.commission_invoiced_at,
                         new.commission_invoice_ref, new.commission_received_total_minor,
                         new.commission_last_receipt_on, new.commission_variance_note,
                         new.lost_reason_code, new.lost_at, new.cancellation_reason_code,
                         new.cancelled_at, new.stalled_since, new.disputed_since,
                         new.disputed_note, new.disputed_resolved_at,
                         new.estimated_external_amount_minor, new.estimated_confidence,
                         new.estimated_source) > 0 then
        raise exception 'deal_born_open'
          using errcode = 'check_violation', detail = 'deal_born_open';
      end if;
    end if;
    return new;
  end if;
  -- UPDATE: the introduction, the instant of the reveal and the birth never change
  if new.id is distinct from old.id
     or new.introduction_id is distinct from old.introduction_id
     or new.revealed_at is distinct from old.revealed_at
     or new.created_at is distinct from old.created_at then
    raise exception 'deal_immutable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'deal_immutable';
  end if;
  return new;
end
$$;

comment on function billing.guard_deal_write() is
  '0403 (04 §5.9, 14 RG76): BEFORE INSERT OR UPDATE OR DELETE on billing.deals. For the roles '
  'influx_%: 23514 deal_born_open unless born open and empty (dated by the base), 55000 deal_kept '
  'on a DELETE. For every role: 55000 deal_immutable when the id, the introduction, revealed_at or '
  'created_at changes. SECURITY INVOKER.';

revoke all on function billing.guard_deal_write() from public, anon, authenticated, service_role;

drop trigger if exists deals_guard_write on billing.deals;
create trigger deals_guard_write
  before insert or update or delete on billing.deals
  for each row execute function billing.guard_deal_write();

-- 6.2 The transitions and the frozen currency (14 RG12, RG19; 04 §5.9)
create or replace function billing.assert_deal_transition()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- 04 §5.9: the currency is frozen once the deal is signed
  if new.currency is distinct from old.currency
     and old.state in ('signed', 'commission_invoiced', 'commission_received', 'cancelled') then
    raise exception 'deal_currency_frozen'
      using errcode = 'object_not_in_prerequisite_state', detail = 'deal_currency_frozen';
  end if;
  if new.state = old.state then
    return new;
  end if;
  if not exists (select 1 from billing.deal_state_transitions t
                  where t.from_state = old.state and t.to_state = new.state and t.is_active) then
    raise exception 'deal_transition_forbidden'
      using errcode = 'object_not_in_prerequisite_state', detail = 'deal_transition_forbidden';
  end if;
  -- EC-L4A-03-6: a reversal says why, in influx.deal_change_reason (transaction-local)
  if exists (select 1 from billing.deal_state_transitions t
              where t.from_state = old.state and t.to_state = new.state and t.requires_reason)
     and length(pg_catalog.btrim(coalesce(
           pg_catalog.current_setting('influx.deal_change_reason', true), ''))) < 10 then
    raise exception 'deal_transition_reason_required'
      using errcode = 'check_violation', detail = 'deal_transition_reason_required';
  end if;
  -- 14 RG19: never back before the signature once a receipt exists
  if new.state in ('open', 'negotiating', 'contract_sent')
     and coalesce(old.commission_received_total_minor, 0) > 0 then
    raise exception 'deal_receipt_exists'
      using errcode = 'object_not_in_prerequisite_state', detail = 'deal_receipt_exists';
  end if;
  return new;
end
$$;

comment on function billing.assert_deal_transition() is
  '0403 (14 RG12, RG19; 04 §5.9): BEFORE UPDATE OF state, currency on billing.deals, for every '
  'role; 55000 deal_currency_frozen once signed, deal_transition_forbidden outside the active rows '
  'of billing.deal_state_transitions, deal_receipt_exists back before the signature with a receipt; '
  '23514 deal_transition_reason_required when a reversal has no reason of ten characters in '
  'influx.deal_change_reason. SECURITY INVOKER.';

revoke all on function billing.assert_deal_transition() from public, anon, authenticated, service_role;

drop trigger if exists deals_transition on billing.deals;
create trigger deals_transition
  before update of state, currency on billing.deals
  for each row execute function billing.assert_deal_transition();

drop trigger if exists deals_touch_updated_at on billing.deals;
create trigger deals_touch_updated_at
  before update on billing.deals
  for each row execute function influx.touch_updated_at();

-- 6.3 The journal of the field changes (14 RG75: written by a trigger, not by the application)
create or replace function billing.journal_deal_field_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- every entered field and every state field; not the owner (ownership_assignments, 0410), the
  -- stall (a daily task) nor the derived receipt columns (commission_receipts, Lot 5)
  c_fields  constant text[] := array[
    'state', 'currency', 'negotiated_amount_minor', 'non_monetary_reason_code',
    'agreed_commission_amount_minor', 'agreed_commission_note', 'commission_payer',
    'advertiser_share_amount_minor', 'creator_share_amount_minor', 'negotiated_tax_basis',
    'commission_tax_basis', 'contract_sent_at', 'contract_sent_channel', 'signed_at',
    'commission_invoiced_at', 'commission_invoice_ref', 'lost_reason_code', 'lost_at',
    'cancellation_reason_code', 'cancelled_at', 'disputed_since', 'disputed_note',
    'disputed_resolved_at', 'estimated_external_amount_minor', 'estimated_confidence',
    'estimated_source'];
  v_old     jsonb := pg_catalog.to_jsonb(old);
  v_new     jsonb := pg_catalog.to_jsonb(new);
  v_account uuid;
  v_reason  text;
begin
  if not exists (select 1 from pg_catalog.unnest(c_fields) as f(name)
                  where v_old -> f.name is distinct from v_new -> f.name) then
    return null;
  end if;
  v_account := nullif(pg_catalog.current_setting('influx.account', true), '')::uuid;
  if v_account is null then
    raise exception 'deal_change_unattributed'
      using errcode = 'check_violation', detail = 'deal_change_unattributed';
  end if;
  v_reason := nullif(pg_catalog.btrim(coalesce(
                pg_catalog.current_setting('influx.deal_change_reason', true), '')), '');
  insert into billing.deal_field_changes
    (deal_id, field_name, old_value, new_value, changed_by_account_id, changed_at, reason)
  select new.id, f.name, v_old ->> f.name, v_new ->> f.name, v_account, pg_catalog.now(), v_reason
    from pg_catalog.unnest(c_fields) as f(name)
   where v_old -> f.name is distinct from v_new -> f.name;
  -- one reason serves one change: the next update of the transaction gives its own
  perform pg_catalog.set_config('influx.deal_change_reason', '', true);
  return null;
end
$$;

comment on function billing.journal_deal_field_changes() is
  '0403 (04 §5.9, 14 RG75, E3): AFTER UPDATE on billing.deals; one line of '
  'billing.deal_field_changes per tracked field that changed, its author from influx.account '
  '(23514 deal_change_unattributed without it), its reason from influx.deal_change_reason, then '
  'cleared; the constraint of the journal refuses a financial field without a reason (23514). '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path, NO EXECUTE for anyone.';

revoke all on function billing.journal_deal_field_changes()
  from public, anon, authenticated, service_role;

drop trigger if exists deals_journal_field_changes on billing.deals;
create trigger deals_journal_field_changes
  after update on billing.deals
  for each row execute function billing.journal_deal_field_changes();

-- 7. Rights (03 I-4; D50: no write before Lot 5) -------------------------------------------------------

do $$
declare
  v_table text;
begin
  foreach v_table in array array['lost_reasons', 'cancellation_reasons', 'non_monetary_reasons',
                                 'deal_state_transitions', 'deals', 'deal_field_changes'] loop
    execute format('alter table billing.%I enable row level security', v_table);
    execute format('alter table billing.%I force row level security', v_table);
    execute format('revoke all on billing.%I from public, anon, authenticated, service_role, '
                   'influx_app, influx_advertiser, influx_creator, influx_agent, influx_admin, '
                   'influx_intro_owner', v_table);
    -- the second line of « no member right »: even a grant written by mistake sees no row
    execute format('drop policy if exists %I on billing.%I', v_table || '_no_member_access', v_table);
    execute format('create policy %I on billing.%I as restrictive for all '
                   'to influx_advertiser, influx_creator using (false) with check (false)',
                   v_table || '_no_member_access', v_table);
  end loop;
end
$$;

grant usage on schema billing to influx_agent, influx_admin;

grant select on billing.deals, billing.deal_field_changes, billing.lost_reasons,
                billing.cancellation_reasons, billing.non_monetary_reasons
   to influx_agent, influx_admin;

do $$
declare
  v_table text;
begin
  foreach v_table in array array['deals', 'deal_field_changes', 'lost_reasons',
                                 'cancellation_reasons', 'non_monetary_reasons'] loop
    execute format('drop policy if exists %I on billing.%I', v_table || '_internal_select', v_table);
    execute format('create policy %I on billing.%I for select to influx_agent, influx_admin '
                   'using ((select influx.has_aal2()))', v_table || '_internal_select', v_table);
  end loop;
end
$$;

-- 7.1 What the reveal (0408) and the journal write, as influx_intro_owner (03 P7 rule 5)
grant usage on schema billing to influx_intro_owner;

grant insert (introduction_id, owner_agent_id, revealed_at)
   on billing.deals to influx_intro_owner;
drop policy if exists deals_intro_owner_insert on billing.deals;
create policy deals_intro_owner_insert on billing.deals
  for insert to influx_intro_owner
  with check (true);

grant insert (deal_id, field_name, old_value, new_value, changed_by_account_id, changed_at, reason)
   on billing.deal_field_changes to influx_intro_owner;
drop policy if exists deal_field_changes_intro_owner_insert on billing.deal_field_changes;
create policy deal_field_changes_intro_owner_insert on billing.deal_field_changes
  for insert to influx_intro_owner
  with check (true);

-- 7.2 The journal to its owner (03 P7 rule 5, window of 0004 §9)
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema billing to influx_intro_owner;
alter function billing.journal_deal_field_changes() owner to influx_intro_owner;
revoke create on schema billing from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 8. The deal of an assignment (0008) -------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_catalog.pg_constraint
                  where conname = 'ownership_assignments_deal_fk'
                    and conrelid = 'backoffice.ownership_assignments'::regclass) then
    alter table backoffice.ownership_assignments
      add constraint ownership_assignments_deal_fk
      foreign key (deal_id) references billing.deals (id);
  end if;
end
$$;

comment on column backoffice.ownership_assignments.deal_id is
  'Foreign key to billing.deals (0403).';

-- 9. End-state assertions ------------------------------------------------------------------------------

do $$
declare
  c_tables  constant text[] := array['billing.lost_reasons', 'billing.cancellation_reasons',
                                     'billing.non_monetary_reasons', 'billing.deal_state_transitions',
                                     'billing.deals', 'billing.deal_field_changes'];
  c_read    constant text[] := array['billing.lost_reasons', 'billing.cancellation_reasons',
                                     'billing.non_monetary_reasons', 'billing.deals',
                                     'billing.deal_field_changes'];
  v_bad     text;
  v_role    text;
begin
  -- RLS enabled and forced, the restrictive member policy on each table
  select string_agg(t, ', ') into v_bad
    from pg_catalog.unnest(c_tables) t
   where not (select relrowsecurity and relforcerowsecurity from pg_catalog.pg_class
               where oid = t::regclass)
      or not exists (select 1 from pg_catalog.pg_policy po
                      where po.polrelid = t::regclass and not po.polpermissive
                        and po.polname = split_part(t, '.', 2) || '_no_member_access');
  if v_bad is not null then
    raise exception 'RLS not forced, or no restrictive member policy, on: %', v_bad;
  end if;

  -- no member, Data API nor other execution role holds a right on the six tables
  select string_agg(ro.rolname || ' ' || t, ', ') into v_bad
    from pg_catalog.unnest(c_tables) t, pg_catalog.pg_roles ro
   where ro.rolname in ('influx_app', 'influx_advertiser', 'influx_creator', 'influx_auth',
                        'influx_worker', 'influx_ops', 'influx_privacy', 'anon', 'authenticated',
                        'service_role')
     and (pg_catalog.has_table_privilege(ro.oid, t::regclass,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(ro.oid, t::regclass,
                                                 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'a role holds a right on a table of 0403: %', v_bad;
  end if;

  -- D50: agents and admins read the deals, their journal and the lists, write nothing
  foreach v_role in array array['influx_agent', 'influx_admin'] loop
    if exists (select 1 from pg_catalog.unnest(c_read) t
                where not pg_catalog.has_table_privilege(v_role, t::regclass, 'SELECT'))
       or exists (select 1 from pg_catalog.unnest(c_tables) t
                   where pg_catalog.has_table_privilege(v_role, t::regclass,
                                                        'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                      or pg_catalog.has_any_column_privilege(v_role, t::regclass,
                                                             'INSERT, UPDATE, REFERENCES'))
       or pg_catalog.has_any_column_privilege(v_role, 'billing.deal_state_transitions', 'SELECT')
    then
      raise exception '% does not read exactly the deals and the lists of 0403, or writes', v_role;
    end if;
  end loop;

  -- influx_intro_owner: three columns of a deal and the journal columns, by INSERT, nothing else
  select string_agg(t || '.' || at.attname, ', ' order by t, at.attname) into v_bad
    from pg_catalog.unnest(array['billing.deals', 'billing.deal_field_changes']) t
    join pg_catalog.pg_attribute at on at.attrelid = t::regclass and at.attnum > 0
                                   and not at.attisdropped
   where pg_catalog.has_column_privilege('influx_intro_owner', at.attrelid, at.attnum, 'INSERT');
  if v_bad is distinct from
       'billing.deal_field_changes.changed_at, billing.deal_field_changes.changed_by_account_id, '
       'billing.deal_field_changes.deal_id, billing.deal_field_changes.field_name, '
       'billing.deal_field_changes.new_value, billing.deal_field_changes.old_value, '
       'billing.deal_field_changes.reason, billing.deals.introduction_id, '
       'billing.deals.owner_agent_id, billing.deals.revealed_at'
     or exists (select 1 from pg_catalog.unnest(c_tables) t
                 where pg_catalog.has_table_privilege('influx_intro_owner', t::regclass,
                                                      'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                    or pg_catalog.has_any_column_privilege('influx_intro_owner', t::regclass,
                                                           'SELECT, UPDATE, REFERENCES')) then
    raise exception 'influx_intro_owner holds more than the birth of a deal and its journal: %', v_bad;
  end if;

  -- the two invoker triggers: migration role, invoker, empty search_path, executed by nobody
  if exists (select 1
               from pg_catalog.pg_proc p
              where p.oid in ('billing.guard_deal_write()'::regprocedure,
                              'billing.assert_deal_transition()'::regprocedure)
                and (pg_catalog.pg_get_userbyid(p.proowner) like 'influx\_%' or p.prosecdef
                     or p.proconfig is distinct from array['search_path=""']
                     or exists (select 1 from pg_catalog.aclexplode(
                                  coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                                 where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner))) then
    raise exception 'a trigger function of 0403 is not invoker, owned by the migration role, '
                    'executed by nobody';
  end if;

  -- the journal: definer of influx_intro_owner, empty search_path, executed by nobody else
  if not exists (select 1
                   from pg_catalog.pg_proc p
                  where p.oid = 'billing.journal_deal_field_changes()'::regprocedure
                    and p.prosecdef
                    and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
                    and p.proconfig = array['search_path=""']
                    and not exists (select 1 from pg_catalog.aclexplode(
                                      coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                                     where a.privilege_type = 'EXECUTE'
                                       and a.grantee <> p.proowner)) then
    raise exception 'billing.journal_deal_field_changes() is not the definer of influx_intro_owner';
  end if;

  -- the rows of 14 RG12, RG22 and 04 §5.9
  if (select count(*) from billing.deal_state_transitions where is_active) <> 18
     or (select count(*) from billing.lost_reasons) <> 12
     or (select count(*) from billing.cancellation_reasons) <> 7
     or (select count(*) from billing.non_monetary_reasons) <> 4 then
    raise exception 'the transitions or the lists are not those of 14 RG12, RG22 and 04 §5.9';
  end if;

  -- the foreign keys of a deal and of an assignment
  if (select count(*) from pg_catalog.pg_constraint
       where contype = 'f'
         and conname in ('ownership_assignments_deal_fk', 'deals_introduction_revealed_fk',
                         'deals_owner_is_internal_fk')) <> 3 then
    raise exception 'a foreign key of 0403 is missing';
  end if;

  -- CLAUDE.md §2: the rates stay empty
  if exists (select 1 from billing.commission_rates) then
    raise exception 'billing.commission_rates is not empty (T16.3)';
  end if;
end
$$;
