-- Verified extraction is not a completed booking: permit IT to transfer held,
-- unbooked Intakes after checking all booking and recovery ledgers.
-- Does not change any existing Intake ownership, status, bookings, or assignments.
create or replace function public.move_policy_intake_automation_to_manual_v2(
  p_intake_id uuid, p_actor_id uuid, p_reason text
) returns boolean
language plpgsql security invoker
set search_path to 'public','pg_catalog'
as $function$
declare
  v_i record;
  v_q record;
  v_auto_state text;
  v_auto_failure_code text;
  v_auto_finished_at timestamptz;
  v_auto_policy_id uuid;
  v_haryana_state text;
  v_haryana_failure_code text;
  v_haryana_finished_at timestamptz;
  v_haryana_policy_id uuid;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_intake_id is null or p_actor_id is null or
     length(btrim(coalesce(p_reason,''))) < 12 or length(p_reason) > 500 then
    raise exception 'invalid_transfer';
  end if;
  -- This lock serializes against the booking-attempt INSERT lane guard.
  select id,processing_lane,status,final_policy_id,assigned_to_profile_id
    into v_i from public.policy_intake_requests
    where id=p_intake_id for update;
  if not found or v_i.processing_lane <> 'automation'
     or v_i.final_policy_id is not null
     or v_i.status not in ('processing','ready_for_review','in_review','needs_attention')
  then return false; end if;
  select state,leased_until into v_q
    from public.policy_intake_ai_processing_queue
    where intake_id=p_intake_id for update;
  if not found or v_q.state not in ('unsupported','exception','failed','verified')
     or (v_q.leased_until is not null and v_q.leased_until > now())
  then return false; end if;

  -- Terminal review_required is a verified failure/hold, not a successful
  -- registration. Claimed, uncertain and booked attempts must never transfer.
  select state,failure_code,finished_at,policy_id
    into v_auto_state,v_auto_failure_code,v_auto_finished_at,v_auto_policy_id
    from public.policy_intake_ai_auto_booking_attempts
    where intake_id=p_intake_id for update;
  if v_auto_state is not null and
     (v_auto_state <> 'review_required'
       or v_auto_finished_at is null or v_auto_policy_id is not null)
  then return false; end if;

  -- A specialized Haryana recovery row can be considered reconciled ONLY when
  -- both ledgers ended in an explicit review hold with no linked policy.
  select state,failure_code,finished_at,policy_id
    into v_haryana_state,v_haryana_failure_code,v_haryana_finished_at,v_haryana_policy_id
    from public.policy_intake_ai_uiic_haryana_review_attempts
    where intake_id=p_intake_id for update;
  if v_haryana_state is not null and not (
      v_haryana_state='review_required'
      and v_haryana_failure_code='canonical_booking_review'
      and v_haryana_finished_at is not null
      and v_haryana_policy_id is null
      and v_auto_state='review_required'
      and v_auto_failure_code='commercial_evidence_review'
  ) then return false; end if;

  -- Other specialized recovery families remain blocked pending individual
  -- reconciliation; do not silently broaden their permission to transfer.
  if exists(select 1 from public.policy_intake_ai_auto_booking_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_stranded_claim_recovery where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_canonical_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_icici_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_reconciled_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_uiic_tractor_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_icici_uncertain_recovery_attempts where intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts where intake_id=p_intake_id)
  then return false; end if;

  update public.policy_intake_requests set processing_lane='manual'
    where id=p_intake_id and processing_lane='automation' and final_policy_id is null;
  if not found then return false; end if;
  insert into public.audit_logs(actor_id,action,table_name,record_id,old_data,new_data)
  values (p_actor_id,'policy_intake_lane_transferred','policy_intake_requests',p_intake_id,
    jsonb_build_object('processing_lane','automation','queue_state',v_q.state,
      'auto_booking_state',v_auto_state,'haryana_state',v_haryana_state),
    jsonb_build_object('processing_lane','manual','reason',btrim(p_reason)));
  return true;
end;
$function$;
revoke all on function public.move_policy_intake_automation_to_manual_v2(uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function public.move_policy_intake_automation_to_manual_v2(uuid,uuid,text)
  to service_role;
