-- Reintroduce explicit queue ownership without modifying existing policy bookings.
-- Deploy only after all auto-booking claims and canonical booking paths have
-- lane-aware protection. Fresh intakes retain the automation default.
begin;
alter table public.policy_intake_requests
  drop constraint if exists policy_intake_processing_lane_allowed;
alter table public.policy_intake_requests
  add constraint policy_intake_processing_lane_allowed
  check (processing_lane in ('automation','manual'));
alter table public.policy_intake_requests
  alter column processing_lane set default 'automation';

CREATE OR REPLACE FUNCTION public.claim_policy_intake_ai_queue_v3(p_max integer DEFAULT 6, p_parser_revision text DEFAULT 'bridge-v1'::text, p_preferred_intake_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(intake_id uuid, document_id uuid, lease_id uuid)
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  if current_user <> 'service_role' then
    raise exception 'service_role_required';
  end if;
  if p_max < 1 or p_max > 8
     or length(p_parser_revision) < 1 or length(p_parser_revision) > 80 then
    raise exception 'invalid_queue_claim_parameters';
  end if;
  insert into public.policy_intake_ai_processing_queue as q
    (intake_id,document_id,parser_revision,state,retry_after)
  select i.id,d.id,p_parser_revision,'pending',now()
    from public.policy_intake_requests i
    join public.policy_intake_documents d on d.intake_id=i.id
      and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    where i.processing_lane='automation'
      and i.final_policy_id is null
      and i.status in ('processing','ready_for_review','in_review','needs_attention')
      and (i.policy_type is null or i.policy_type in ('motor','non_motor','life','health'))
      and (p_preferred_intake_id is null or i.id=p_preferred_intake_id)
  on conflict on constraint policy_intake_ai_processing_queue_pkey do update
    set document_id=excluded.document_id,
        parser_revision=excluded.parser_revision,
        state='pending',exception_codes='{}'::text[],field_keys='{}'::text[],
        parser_id=null,checks_passed=0,extraction_fingerprint=null,
        lease_id=null,leased_until=null,attempts=0,retry_after=now(),
        last_error_code=null,processed_at=null,updated_at=now()
    where q.document_id is distinct from excluded.document_id
       or (q.parser_revision is distinct from excluded.parser_revision
           and q.state <> 'duplicate');
  return query
    with selected as (
      select q.intake_id
      from public.policy_intake_ai_processing_queue q
      join public.policy_intake_requests i on i.id=q.intake_id
      where i.processing_lane='automation'
      and i.final_policy_id is null
        and i.status in ('processing','ready_for_review','in_review','needs_attention')
        and (p_preferred_intake_id is null or q.intake_id=p_preferred_intake_id)
        and (
          (q.state in ('pending','failed') and q.retry_after<=now() and (q.attempts<5 or (q.state='failed' and q.last_error_code='n8n_unavailable' and q.attempts<12 and i.created_at >= '2026-11-27 00:00:00+00'::timestamptz and not exists (select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=q.intake_id))))
          or (q.state='processing' and q.leased_until<now() and q.attempts<5)
        )
      order by case when i.policy_type='motor' and i.file_name ilike '3005%' then 0 else 1 end,
               q.retry_after asc,q.created_at asc
      limit p_max for update of q skip locked
    ), claimed as (
      update public.policy_intake_ai_processing_queue q
      set state='processing',lease_id=gen_random_uuid(),
          leased_until=now()+interval '4 minutes',
          attempts=q.attempts+1,updated_at=now()
      from selected s
      where q.intake_id=s.intake_id
      returning q.intake_id,q.document_id,q.lease_id
    )
    select c.intake_id,c.document_id,c.lease_id from claimed c;
end;
$function$;

revoke all on function public.claim_policy_intake_ai_queue_v3(integer,text,uuid)
from public,anon,authenticated;
grant execute on function public.claim_policy_intake_ai_queue_v3(integer,text,uuid)
to service_role;
comment on function public.claim_policy_intake_ai_queue_v3(integer,text,uuid)
is 'Service-only explicit automation lane queue, safe from manual intake interference. No policy booking.';



-- Even older specialized booking claim RPCs without a lane predicate must not
-- create a new automatic-booking attempt for a manual-owned Intake.
-- Fail closed at the durable ledger boundary, independently of web requests.
create or replace function public.enforce_automation_lane_for_ai_booking_attempt()
returns trigger language plpgsql security invoker
set search_path to 'public','pg_catalog' as $guard$
begin
  if not exists (select 1 from public.policy_intake_requests
      where id=new.intake_id and processing_lane='automation'
        and final_policy_id is null for update) then
    raise exception 'ai_booking_requires_automation_lane';
  end if;
  return new;
end;
$guard$;

do $guards$
declare v_table text;
begin
  foreach v_table in array array[
    'policy_intake_ai_auto_booking_attempts',
    'policy_intake_ai_auto_booking_recovery_attempts',
    'policy_intake_ai_stranded_claim_recovery',
    'policy_intake_ai_canonical_recovery_attempts',
    'policy_intake_ai_icici_recovery_attempts',
    'policy_intake_ai_reconciled_recovery_attempts',
    'policy_intake_ai_uiic_tractor_recovery_attempts',
    'policy_intake_ai_icici_uncertain_recovery_attempts',
    'policy_intake_ai_uiic_haryana_review_attempts',
    'policy_intake_ai_digit_20261126_recovery_attempts'
  ] loop
    if to_regclass('public.'||v_table) is not null then
      execute format('drop trigger if exists enforce_ai_intake_lane_before_insert on public.%I',v_table);
      execute format('create trigger enforce_ai_intake_lane_before_insert before insert on public.%I for each row execute function public.enforce_automation_lane_for_ai_booking_attempt()',v_table);
    end if;
  end loop;
end;
$guards$;

-- IT-only transaction. Existing human assignments and saved drafts are preserved.
-- No automatic transfer based on a parser error.
-- Booking attempts/recovery ledger entries block transfer until reconciled.
create or replace function public.move_policy_intake_automation_to_manual_v2(
  p_intake_id uuid, p_actor_id uuid, p_reason text
) returns boolean
language plpgsql security invoker
set search_path to 'public','pg_catalog'
as $function$
declare v_i record; v_q record;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_intake_id is null or p_actor_id is null or
    length(btrim(coalesce(p_reason,''))) < 12 or length(p_reason)>500 then
    raise exception 'invalid_transfer';
  end if;
  select id,processing_lane,status,final_policy_id,assigned_to_profile_id
    into v_i from public.policy_intake_requests
    where id=p_intake_id for update;
  if not found or v_i.processing_lane <> 'automation'
     or v_i.final_policy_id is not null
     or v_i.status not in ('processing','ready_for_review','in_review','needs_attention') then
    return false;
  end if;
  select state,leased_until into v_q
    from public.policy_intake_ai_processing_queue
    where intake_id=p_intake_id for update;
  if not found or v_q.state not in ('unsupported','exception','failed')
     or (v_q.leased_until is not null and v_q.leased_until > now()) then return false; end if;
  if exists(select 1 from public.policy_intake_ai_auto_booking_attempts
      where intake_id=p_intake_id and state <> 'review_required') then return false; end if;
  -- Conservatively forbid all recovery-ledger entries (including terminal ones).
  -- A separate, reviewed reconciliation mechanism can later permit individual cases.
  if exists(select 1 from public.policy_intake_ai_auto_booking_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_stranded_claim_recovery where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_canonical_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_icici_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_reconciled_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_uiic_tractor_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_icici_uncertain_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_uiic_haryana_review_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts where intake_id=p_intake_id)
    then return false; end if;
  update public.policy_intake_requests set processing_lane='manual'
    where id=p_intake_id and processing_lane='automation' and final_policy_id is null;
  if not found then return false; end if;
  insert into public.audit_logs(actor_id,action,table_name,record_id,old_data,new_data)
    values (p_actor_id,'policy_intake_lane_transferred','policy_intake_requests',p_intake_id,
      jsonb_build_object('processing_lane','automation','queue_state',v_q.state),
      jsonb_build_object('processing_lane','manual','reason',btrim(p_reason)));
  return true;
end;
$function$;
revoke all on function public.move_policy_intake_automation_to_manual_v2(uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function public.move_policy_intake_automation_to_manual_v2(uuid,uuid,text)
  to service_role;
commit;
