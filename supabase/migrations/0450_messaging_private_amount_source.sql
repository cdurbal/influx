-- =============================================================================
-- 0450_messaging_private_amount_source.sql
-- L4J line 04 (jalons/l4j/04.md; l4j/modele.md §5, §6, §8; 12 RG162 to RG166, CA90; 03 C(53); 04 §5.7.2).
--
-- An amount confided in private, found in base without a text. Before an agent's send, the application asks
-- the base whether an amount of the agent's text was written, identical, by a party in its own aparté that the
-- readers of the target channel do not share (RG162): the two apartés for the common thread, the other
-- party's for an aparté. The base answers with the role of that party, or nothing: never a text, an excerpt,
-- an amount nor a message identifier (RG164). An amount the party itself wrote in the common thread is no
-- longer a secret. Sending despite the alert writes amount_warning.overridden (agent, conversation, channel)
-- to the register and opens AL78 for the administrators, never the amount (RG165). Nothing is stored by the
-- check itself; no member response changes; no table, no column.
--
-- The rule amt-1 (RG166, modele §5) exists once in each language: the pattern of extract_amounts() below is the
-- very text of AMOUNT_PATTERN in packages/domain/src/messaging/amounts.ts, both played on the shared corpus
-- packages/domain/fixtures/message-amount-corpus.json (L4J-T3).
--
-- Signalled I-4 (modele §8): three functions of influx_read_definer (one invoker, two SECURITY DEFINER), one
-- SECURITY DEFINER function of influx_intro_owner, two policies of influx_intro_owner on backoffice (the
-- instance and the definition of AL78), one code of audit.event_types, one alert definition. No member role
-- executes any of them, and none is a route by itself.
--
-- 1. The catalogue: amount_warning.overridden (audit.event_types), AL78 (backoffice.alert_definitions).
-- 2. The policies of influx_intro_owner on AL78.
-- 3. influx_read_definer: messaging.extract_amounts(text) (IMMUTABLE, the rule),
--    messaging.private_amount_source(uuid, message_channel, text[]) (STABLE, the source),
--    messaging.message_amounts(uuid) (STABLE, the tokens of the session's own message just sent).
-- 4. influx_intro_owner: messaging.record_amount_warning_override(uuid).
-- 5. End-state assertions (T16).
--
-- Micro-gaps:
--   EC-L4J-A-1   04 §5.7.2 (4) said numeric[]: p_amounts is the text[] of the tokens of amt-1 (EUR:4550),
--                aligned in 04 by this line.
--   EC-L4J-04-1  an unknown conversation is refused like a conversation the agent does not take part in,
--                55000 not_participant (no existence oracle).
--   EC-L4J-04-2  a number is the whole run of digits and separators: « 2025 4 550 € » or « 4550.555 € »
--                find nothing; K counts as k; a space is allowed on each side of k.
--   EC-L4J-04-3  the override is recorded once per message: a second call for the same message, AL78 open,
--                writes nothing and answers false.
--
-- ROLLBACK: drop functions messaging.record_amount_warning_override(uuid), messaging.message_amounts(uuid),
-- messaging.private_amount_source(uuid, messaging.message_channel, text[]), messaging.extract_amounts(text);
-- drop policies alert_instances_intro_owner_amount_insert and alert_definitions_intro_owner_amount_select;
-- delete the AL78 definition when no instance refers to it; the event type stays (append-only register).
-- =============================================================================

-- 1. The catalogue (modele §6; 04 §5.7.2, §12.1 point 7) ------------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('amount_warning.overridden', 'messaging', 'message', 'sensitive', 'exported')
on conflict (code) do nothing;

insert into backoffice.alert_definitions
  (code, label_key, nature, threshold_value, recipient_roles, source_document) values
  ('AL78', 'alert.AL78', 'evenement', '{"basis": "audit.amount_warning.overridden"}'::jsonb,
   array['admin'], '12 RG165; l4j/modele.md §6')
on conflict (code) do nothing;

-- 2. The rights of influx_intro_owner on AL78 ----------------------------------------------------------------

-- the instance: an internal session in aal2, on its own message sent in this transaction (as AL9, 0439)
drop policy if exists alert_instances_intro_owner_amount_insert on backoffice.alert_instances;
create policy alert_instances_intro_owner_amount_insert on backoffice.alert_instances
  for insert to influx_intro_owner
  with check (alert_code = 'AL78' and subject_type = 'message'
              and acknowledged_at is null and closed_at is null
              and (select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and exists (select 1
                            from messaging.message_send_keys k
                           where k.message_id::text = alert_instances.subject_id
                             and k.account_id = (select influx.current_account_id())
                             and k.created_at = pg_catalog.now()));

-- the definition (an inactive AL78 opens nothing)
drop policy if exists alert_definitions_intro_owner_amount_select on backoffice.alert_definitions;
create policy alert_definitions_intro_owner_amount_select on backoffice.alert_definitions
  for select to influx_intro_owner using (code = 'AL78');

-- 3. The functions of influx_read_definer, created as its owner (03 P7 rule 5) ---------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_read_definer', current_user);
end
$$;
grant create on schema messaging to influx_read_definer;
set role influx_read_definer;

-- the rule amt-1: the tokens of a text, distinct, in the order of their first appearance, at most 50
create or replace function messaging.extract_amounts(p_text text)
returns text[]
language plpgsql
immutable
parallel safe
set search_path = ''
as $fn$
declare
  -- AMOUNT_PATTERN of packages/domain/src/messaging/amounts.ts, verbatim (L4J-T3 compares the two)
  c_pattern  constant text := $re$(\u20ac|\$|\u00a3|(?<![A-Za-z])(?:US\$|CA\$|C\$|A\$|[Ee][Uu][Rr][Oo][Ss]?|[Dd][Oo][Ll][Ll][Aa][Rr][Ss]?|eur|usd|gbp|chf|AED|AFN|ALL|AMD|AOA|ARS|AUD|AWG|AZN|BAM|BBD|BDT|BHD|BIF|BMD|BND|BOB|BRL|BSD|BTN|BWP|BYN|BZD|CAD|CDF|CHF|CLP|CNY|COP|CRC|CUP|CVE|CZK|DJF|DKK|DOP|DZD|EGP|ERN|ETB|EUR|FJD|FKP|GBP|GEL|GHS|GIP|GMD|GNF|GTQ|GYD|HKD|HNL|HTG|HUF|IDR|ILS|INR|IQD|IRR|ISK|JMD|JOD|JPY|KES|KGS|KHR|KMF|KPW|KRW|KWD|KYD|KZT|LAK|LBP|LKR|LRD|LSL|LYD|MAD|MDL|MGA|MKD|MMK|MNT|MOP|MRU|MUR|MVR|MWK|MXN|MYR|MZN|NAD|NGN|NIO|NOK|NPR|NZD|OMR|PAB|PEN|PGK|PHP|PKR|PLN|PYG|QAR|RON|RSD|RUB|RWF|SAR|SBD|SCR|SDG|SEK|SGD|SHP|SLE|SOS|SRD|SSP|STN|SVC|SYP|SZL|THB|TJS|TMT|TND|TOP|TRY|TTD|TWD|TZS|UAH|UGX|USD|UYU|UZS|VED|VES|VND|VUV|WST|XAF|XCD|XCG|XOF|XPF|YER|ZAR|ZMW|ZWG))[\u0020\u00a0\u202f\u2009]?((?<![0-9])(?<![0-9][.,'\u2019\u0020\u00a0\u202f\u2009])(?:[0-9]{1,3}(?:\u0020[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:\u00a0[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:\u202f[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:\u2009[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:'[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:\u2019[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:\.[0-9]{3})+(?:,[0-9]{1,2})?|[0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:[.,][0-9]{1,2})?)(?![0-9])(?![.,'\u2019\u0020\u00a0\u202f\u2009][0-9]))(?:[\u0020\u00a0\u202f\u2009]?([kK])(?![A-Za-z]))?|((?<![0-9])(?<![0-9][.,'\u2019\u0020\u00a0\u202f\u2009])(?:[0-9]{1,3}(?:\u0020[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:\u00a0[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:\u202f[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:\u2009[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:'[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:\u2019[0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{1,3}(?:\.[0-9]{3})+(?:,[0-9]{1,2})?|[0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:[.,][0-9]{1,2})?)(?![0-9])(?![.,'\u2019\u0020\u00a0\u202f\u2009][0-9]))(?:[\u0020\u00a0\u202f\u2009]?([kK]))?[\u0020\u00a0\u202f\u2009]?(\u20ac|\$|\u00a3|US\$|CA\$|C\$|A\$|(?:[Ee][Uu][Rr][Oo][Ss]?|[Dd][Oo][Ll][Ll][Aa][Rr][Ss]?|eur|usd|gbp|chf|AED|AFN|ALL|AMD|AOA|ARS|AUD|AWG|AZN|BAM|BBD|BDT|BHD|BIF|BMD|BND|BOB|BRL|BSD|BTN|BWP|BYN|BZD|CAD|CDF|CHF|CLP|CNY|COP|CRC|CUP|CVE|CZK|DJF|DKK|DOP|DZD|EGP|ERN|ETB|EUR|FJD|FKP|GBP|GEL|GHS|GIP|GMD|GNF|GTQ|GYD|HKD|HNL|HTG|HUF|IDR|ILS|INR|IQD|IRR|ISK|JMD|JOD|JPY|KES|KGS|KHR|KMF|KPW|KRW|KWD|KYD|KZT|LAK|LBP|LKR|LRD|LSL|LYD|MAD|MDL|MGA|MKD|MMK|MNT|MOP|MRU|MUR|MVR|MWK|MXN|MYR|MZN|NAD|NGN|NIO|NOK|NPR|NZD|OMR|PAB|PEN|PGK|PHP|PKR|PLN|PYG|QAR|RON|RSD|RUB|RWF|SAR|SBD|SCR|SDG|SEK|SGD|SHP|SLE|SOS|SRD|SSP|STN|SVC|SYP|SZL|THB|TJS|TMT|TND|TOP|TRY|TTD|TWD|TZS|UAH|UGX|USD|UYU|UZS|VED|VES|VND|VUV|WST|XAF|XCD|XCG|XOF|XPF|YER|ZAR|ZMW|ZWG)(?![A-Za-z]))$re$;
  v_match    text[];
  v_marker   text;
  v_number   text;
  v_decimal  text;
  v_integer  text;
  v_token    text;
  v_tokens   text[] := '{}';
begin
  if p_text is null or p_text = '' then
    return v_tokens;
  end if;
  for v_match in select m from pg_catalog.regexp_matches(p_text, c_pattern, 'g') as m loop
    -- groups 1 to 3: a marker before the number; 4 to 6: a marker after it
    v_marker := coalesce(v_match[1], v_match[6]);
    v_number := coalesce(v_match[2], v_match[4]);
    v_decimal := coalesce(pg_catalog.substring(v_number, '[.,]([0-9]{1,2})$'), '');
    v_integer := pg_catalog.regexp_replace(
                   case when v_decimal = '' then v_number
                        else pg_catalog.left(v_number,
                                             pg_catalog.length(v_number) - pg_catalog.length(v_decimal) - 1)
                   end, '[^0-9]', '', 'g');
    -- more than 12 digits is not an amount
    continue when pg_catalog.length(v_integer) > 12;
    if coalesce(v_match[3], v_match[5]) is not null then
      -- k is worth 1000: the decimals move into the integer
      v_integer := v_integer || pg_catalog.rpad(v_decimal, 3, '0');
      v_decimal := '';
    else
      v_decimal := pg_catalog.rtrim(v_decimal, '0');
    end if;
    v_integer := coalesce(nullif(pg_catalog.ltrim(v_integer, '0'), ''), '0');
    v_token := case
                 when v_marker in (U&'\20AC', 'eur') or pg_catalog.lower(v_marker) in ('euro', 'euros')
                   then 'EUR'
                 when v_marker in ('$', 'US$', 'usd') or pg_catalog.lower(v_marker) in ('dollar', 'dollars')
                   then 'USD'
                 when v_marker in (U&'\00A3', 'gbp') then 'GBP'
                 when v_marker = 'chf' then 'CHF'
                 when v_marker in ('C$', 'CA$') then 'CAD'
                 when v_marker = 'A$' then 'AUD'
                 else v_marker
               end
               || ':' || v_integer
               || case when v_decimal = '' then '' else '.' || v_decimal end;
    if not (v_token = any (v_tokens)) then
      v_tokens := v_tokens || v_token;
      exit when pg_catalog.cardinality(v_tokens) >= 50;
    end if;
  end loop;
  return v_tokens;
end
$fn$;

comment on function messaging.extract_amounts(text) is
  '0450 (l4j/modele.md §5; 12 RG166): the rule amt-1, the amounts of a text as tokens <ISO code>:<integer>'
  '[.<decimals>] (EUR:4550), distinct, in the order of their first appearance, at most 50; a number attached '
  'to a currency marker, before or after it. Its pattern is AMOUNT_PATTERN of packages/domain (amounts.ts), '
  'verbatim; both play the shared corpus (L4J-T3). IMMUTABLE, SECURITY INVOKER owned by influx_read_definer; '
  'EXECUTE for influx_intro_owner alone (the doors of L4J line 05).';

revoke all on function messaging.extract_amounts(text) from public, anon, authenticated, service_role;
grant execute on function messaging.extract_amounts(text) to influx_intro_owner;

-- 12 CA90 and RG166, asserted by the owner: « 4 550 € » and « 4550 EUR » are one token; in words or without
-- a currency, none
do $$
begin
  if messaging.extract_amounts(U&'4 550 \20AC') is distinct from array['EUR:4550']
     or messaging.extract_amounts('4550 EUR') is distinct from array['EUR:4550']
     or messaging.extract_amounts('quatre mille cinq cent cinquante euros') <> '{}'::text[]
     or messaging.extract_amounts('4550') <> '{}'::text[] then
    raise exception 'T16 0450: the rule amt-1 breaks 12 CA90 or RG166';
  end if;
end
$$;

-- the source of an amount: the role of each party whose own aparté, unread by the readers of the channel,
-- holds one of the given tokens, unless that party wrote it in the common thread
create or replace function messaging.private_amount_source(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel,
  p_amounts          text[])
returns table (party messaging.participant_role)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller  uuid := influx.current_account_id();
  v_role    identity.account_role := influx.current_account_role();
  v_kind    messaging.conversation_kind;
begin
  -- 1. the caller: an agent or an administrator in aal2, its account active and holding the role
  if v_caller is null or v_role is null or v_role::text not in ('agent', 'admin')
     or not influx.has_aal2()
     or not exists (select 1
                      from identity.accounts a
                      join identity.account_roles r on r.account_id = a.id and r.role = v_role
                     where a.id = v_caller and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;

  -- 2. the question: a channel and at most 50 tokens of amt-1
  if p_channel is null then
    raise exception 'channel_required'
      using errcode = 'invalid_parameter_value', detail = 'channel_required';
  end if;
  if p_amounts is null or pg_catalog.cardinality(p_amounts) > 50
     or exists (select 1 from pg_catalog.unnest(p_amounts) as t (token)
                 where t.token is null
                    or t.token !~ '^[A-Z]{3}:(0|[1-9][0-9]{0,14})(\.[0-9]?[1-9])?$') then
    raise exception 'amounts_invalid'
      using errcode = 'invalid_parameter_value', detail = 'amounts_invalid';
  end if;

  -- 3. an active agent participant of the conversation (an unknown one answers the same, EC-L4J-04-1)
  if not exists (select 1
                   from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = v_caller
                    and p.participant_role = 'agent'
                    and p.left_at is null) then
    raise exception 'not_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_participant';
  end if;

  -- 4. a direct exchange has no other party; no token, no source
  select c.kind into v_kind from messaging.conversations c where c.id = p_conversation_id;
  if v_kind is distinct from 'introduction' or pg_catalog.cardinality(p_amounts) = 0 then
    return;
  end if;

  -- 5. RG162: the common thread reads both apartés, an aparté the other party's
  return query
    select s.party
      from (values ('advertiser'::messaging.participant_role,
                    'advertiser_private'::messaging.message_channel, 1),
                   ('creator'::messaging.participant_role,
                    'creator_private'::messaging.message_channel, 2)) as s (party, aparte, rank)
     where (p_channel = 'common'
            or (p_channel = 'advertiser_private' and s.party = 'creator')
            or (p_channel = 'creator_private' and s.party = 'advertiser'))
       and exists (
             select 1
               from (select pg_catalog.unnest(messaging.extract_amounts(m.body)) as token
                       from messaging.messages m
                      where m.conversation_id = p_conversation_id
                        and m.channel = s.aparte
                        and m.kind = 'member'
                        and m.sender_role = s.party
                        and m.body ~ '[0-9]'
                     except
                     select pg_catalog.unnest(messaging.extract_amounts(m.body))
                       from messaging.messages m
                      where m.conversation_id = p_conversation_id
                        and m.channel = 'common'
                        and m.kind = 'member'
                        and m.sender_role = s.party
                        and m.body ~ '[0-9]') as confided
              where confided.token = any (p_amounts))
     order by s.rank;
end
$$;

comment on function messaging.private_amount_source(uuid, messaging.message_channel, text[]) is
  '0450 (l4j/modele.md §5; 12 RG162, RG164; 03 C(53)): for an active agent participant in aal2 (else 42501 '
  'forbidden, 55000 not_participant), the roles (advertiser, creator; 0 to 2 rows) of the parties whose own '
  'messages in their own aparté hold one of the given tokens of amt-1, minus the tokens that party wrote in '
  'the common thread: both apartés for the common channel, the other party''s for an aparté; nothing for a '
  'direct exchange. Never a text, an excerpt, an amount nor a message identifier. STABLE (read-only), '
  'SECURITY DEFINER owned by influx_read_definer, empty search_path; EXECUTE for influx_agent, influx_admin '
  'and influx_intro_owner; no member role.';

revoke all on function messaging.private_amount_source(uuid, messaging.message_channel, text[])
  from public, anon, authenticated, service_role;
grant execute on function messaging.private_amount_source(uuid, messaging.message_channel, text[])
  to influx_agent, influx_admin, influx_intro_owner;

-- the tokens of the session's own agent message sent in this transaction, for the override's record alone
create or replace function messaging.message_amounts(p_message_id uuid)
returns table (conversation_id uuid, channel messaging.message_channel, amounts text[])
language sql
stable
security definer
set search_path = ''
as $$
  select m.conversation_id, m.channel, messaging.extract_amounts(m.body)
    from messaging.messages m
   where m.id = p_message_id
     and m.sender_account_id = influx.current_account_id()
     and m.sender_role = 'agent'
     and m.kind = 'member'
     and m.created_at = pg_catalog.now()
     and influx.current_account_role()::text in ('agent', 'admin')
     and influx.has_aal2()
$$;

comment on function messaging.message_amounts(uuid) is
  '0450 (l4j/modele.md §6): the conversation, the channel and the tokens of amt-1 of the session''s own '
  'agent message sent in this transaction (created_at = now()), for an agent or an administrator in aal2; '
  'nothing otherwise. Re-extracted in base so that the record of an override never trusts the application. '
  'SECURITY DEFINER owned by influx_read_definer, empty search_path; EXECUTE for influx_intro_owner alone '
  '(record_amount_warning_override).';

revoke all on function messaging.message_amounts(uuid) from public, anon, authenticated, service_role;
grant execute on function messaging.message_amounts(uuid) to influx_intro_owner;

reset role;
revoke create on schema messaging from influx_read_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_read_definer', current_user);
end
$$;

-- 4. The record of an override, a function of influx_intro_owner ----------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

create or replace function messaging.record_amount_warning_override(p_message_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_conversation_id  uuid;
  v_channel          messaging.message_channel;
  v_amounts          text[];
begin
  perform messaging.require_internal_session();
  if p_message_id is null then
    return false;
  end if;

  -- the session's own message, just sent, its tokens re-extracted in base
  select a.conversation_id, a.channel, a.amounts
    into v_conversation_id, v_channel, v_amounts
    from messaging.message_amounts(p_message_id) a;
  if v_conversation_id is null or pg_catalog.cardinality(v_amounts) = 0 then
    return false;
  end if;

  -- an override only when a source exists, once per message (EC-L4J-04-3)
  if not exists (select 1
                   from messaging.private_amount_source(v_conversation_id, v_channel, v_amounts))
     or exists (select 1
                  from backoffice.alert_instances i
                 where i.alert_code = 'AL78'
                   and i.subject_type = 'message'
                   and i.subject_id = p_message_id::text) then
    return false;
  end if;

  -- RG165: the agent (the session), the conversation and the channel, never the amount
  perform audit.append('amount_warning.overridden', 'message', p_message_id,
                       pg_catalog.jsonb_build_object('conversation_id', v_conversation_id,
                                                     'channel', v_channel));
  if exists (select 1 from backoffice.alert_definitions d where d.code = 'AL78' and d.is_active) then
    insert into backoffice.alert_instances (alert_code, subject_type, subject_id)
    values ('AL78', 'message', p_message_id::text);
  end if;
  return true;
end
$$;

comment on function messaging.record_amount_warning_override(uuid) is
  '0450 (l4j/modele.md §6; 12 RG163, RG165): called by the agent send route in the transaction of a send made '
  'despite the amount alert. For the session''s own agent message just sent (message_amounts), when '
  'private_amount_source still names a party: writes amount_warning.overridden (subject the message; payload '
  'the conversation and the channel; the agent is the actor; never the amount) and opens AL78 for the '
  'administrators when active, once per message; true then, false otherwise. 42501 forbidden outside an '
  'internal session in aal2. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent and influx_admin.';

revoke all on function messaging.record_amount_warning_override(uuid)
  from public, anon, authenticated, service_role;
grant execute on function messaging.record_amount_warning_override(uuid) to influx_agent, influx_admin;

reset role;
revoke create on schema messaging from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 5. End-state assertions (T16) ------------------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  v_fn       record;
begin
  for v_fn in
    select f.signature, f.owner, f.definer, f.volatility, f.grantees
      from (values
        ('messaging.extract_amounts(text)', 'influx_read_definer', false, 'i', 'influx_intro_owner'),
        ('messaging.private_amount_source(uuid,messaging.message_channel,text[])', 'influx_read_definer',
         true, 's', 'influx_admin,influx_agent,influx_intro_owner'),
        ('messaging.message_amounts(uuid)', 'influx_read_definer', true, 's', 'influx_intro_owner'),
        ('messaging.record_amount_warning_override(uuid)', 'influx_intro_owner', true, 'v',
         'influx_admin,influx_agent'))
           f (signature, owner, definer, volatility, grantees)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = v_fn.owner
            and p.prosecdef = v_fn.definer
            and p.provolatile = v_fn.volatility
            and p.proconfig = array['search_path=""']
            and p.prosrc !~* c_dynamic
            and p.prosrc !~* '\mbilling\.'
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = v_fn.grantees) then
      raise exception 'T16 0450: % is not the static function of % executed by % alone',
        v_fn.signature, v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- RG164: the source answers a role, one column, never a text, an amount nor an identifier
  if (select pg_catalog.array_agg(a.name::text || ':' || pg_catalog.format_type(a.type, null))
        from pg_catalog.pg_proc p,
             rows from (pg_catalog.unnest(p.proargnames), pg_catalog.unnest(p.proargmodes),
                        pg_catalog.unnest(p.proallargtypes)) as a (name, mode, type)
       where p.oid = 'messaging.private_amount_source(uuid,messaging.message_channel,text[])'::regprocedure
         and a.mode = 't')
     is distinct from array['party:messaging.participant_role'] then
    raise exception 'T16 0450: private_amount_source serves something else than a role';
  end if;

  -- every code of reference.currencies is a marker of the pattern, before and after the number (the
  -- behaviour is proven by L4J-T3)
  if exists (select 1
               from reference.currencies c, pg_catalog.pg_proc p
              where p.oid = 'messaging.extract_amounts(text)'::regprocedure
                and (select pg_catalog.count(*)
                       from pg_catalog.regexp_matches(p.prosrc, '[|]' || c.code || '[|)]', 'g')) <> 2) then
    raise exception 'T16 0450: a code of reference.currencies is not a marker of amt-1';
  end if;

  -- the catalogue and the two policies, on influx_intro_owner alone
  if not exists (select 1 from audit.event_types e
                  where e.code = 'amount_warning.overridden' and e.subject_type = 'message')
     or not exists (select 1 from backoffice.alert_definitions d
                     where d.code = 'AL78' and d.recipient_roles = array['admin']) then
    raise exception 'T16 0450: amount_warning.overridden or AL78 is missing';
  end if;
  if (select pg_catalog.count(*) from pg_catalog.pg_policies p
       where (p.schemaname, p.tablename, p.policyname) in
             (('backoffice', 'alert_instances', 'alert_instances_intro_owner_amount_insert'),
              ('backoffice', 'alert_definitions', 'alert_definitions_intro_owner_amount_select'))
         and p.roles = array['influx_intro_owner']::name[]
         and p.permissive = 'PERMISSIVE') <> 2 then
    raise exception 'T16 0450: the two policies of 0450 are missing';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname in ('influx_read_definer', 'influx_intro_owner')
                and (r.rolbypassrls or r.rolsuper)) then
    raise exception 'T16 0450: a definer role bypasses RLS';
  end if;
end
$$;
