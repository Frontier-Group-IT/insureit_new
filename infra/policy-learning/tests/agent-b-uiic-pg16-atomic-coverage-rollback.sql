-- Agent B isolated integration fixture. NOT a production migration or booking entry point.
-- The real public.onboard_motor_policy(jsonb) is invoked within the SAME
-- PostgreSQL transaction/subtransaction as the source-to-persisted assertion.
-- An exception after INSERT aborts the entire policy/vehicle/finance write.
\set ON_ERROR_STOP on

create function public.agent_b_isolated_bundled_atomic_booking(
  p_payload jsonb, p_certified_source_coverage jsonb
) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_result jsonb;
  v_policy record;
  v_source jsonb := p_certified_source_coverage;
begin
  -- The test-only caller supplies the source contract. Real admission MUST
  -- derive this exclusively from the independently authenticated original PDF,
  -- current document identity and authorized source certification; never from
  -- arbitrary website/client JSON.
  if v_source is null
     or v_source->>'parser_id' <> 'united_india_private_car_bundled_native_pdf'
     or v_source->>'intake_id' <> 'PIR-261202-A76C08'
     or v_source->>'od_start' <> '2026-11-24'
     or v_source->>'od_end' <> '2027-11-23'
     or v_source->>'tp_start' <> '2026-11-24'
     or v_source->>'tp_end' <> '2029-11-23'
     or v_source->>'cpa_start' <> '2026-11-24'
     or v_source->>'cpa_end' <> '2027-11-23'
  then
    raise exception using errcode='23514', message='AGENT_B_SOURCE_CONTRACT_NOT_CERTIFIED';
  end if;

  v_result := public.onboard_motor_policy(p_payload);
  if v_result->>'ok' is distinct from 'true'
     or nullif(v_result->>'policyId','') is null then
    raise exception using errcode='23514', message='AGENT_B_CANONICAL_BOOKING_NOT_CONFIRMED';
  end if;
  select p.start_date, p.end_date, p.od_valid_from, p.od_valid_upto,
         p.tp_valid_from, p.tp_valid_upto, p.cpa_valid_from, p.cpa_valid_upto
    into v_policy
    from public.policies p
    where p.id = (v_result->>'policyId')::uuid;
  if not found
    or v_policy.start_date is distinct from (v_source->>'od_start')::date
    or v_policy.end_date is distinct from (v_source->>'od_end')::date
    or v_policy.od_valid_from is distinct from (v_source->>'od_start')::date
    or v_policy.od_valid_upto is distinct from (v_source->>'od_end')::date
    or v_policy.tp_valid_from is distinct from (v_source->>'tp_start')::date
    or v_policy.tp_valid_upto is distinct from (v_source->>'tp_end')::date
    or v_policy.cpa_valid_from is distinct from (v_source->>'cpa_start')::date
    or v_policy.cpa_valid_upto is distinct from (v_source->>'cpa_end')::date
  then
    raise exception using errcode='23514', message='AGENT_B_CANONICAL_COVERAGE_MISMATCH';
  end if;
  return v_result;
end
$$;
revoke all on function public.agent_b_isolated_bundled_atomic_booking(jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.agent_b_isolated_bundled_atomic_booking(jsonb,jsonb) to service_role;

do $$
declare
  v_expected jsonb := jsonb_build_object(
    'parser_id','united_india_private_car_bundled_native_pdf',
    'intake_id','PIR-261202-A76C08',
    'od_start','2026-11-24','od_end','2027-11-23',
    'tp_start','2026-11-24','tp_end','2029-11-23',
    'cpa_start','2026-11-24','cpa_end','2027-11-23'
  );
  v_before_policies bigint;
  v_before_vehicles bigint;
  v_before_premiums bigint;
  v_after_policies bigint;
  v_after_vehicles bigint;
  v_after_premiums bigint;
  v_error text;
begin
  select count(*) into v_before_policies from public.policies;
  select count(*) into v_before_vehicles from public.vehicles;
  select count(*) into v_before_premiums from public.policy_premium_details;
  if v_before_policies <> 4 or v_before_vehicles <> 4
  then raise exception 'unexpected prefixture policy/vehicle counts'; end if;

  begin
    perform public.agent_b_isolated_bundled_atomic_booking(
      public.agent_b_synthetic_booking_payload(6), v_expected
    );
    raise exception 'BLOCKER: current SQL incorrectly committed three-year CPA';
  exception when check_violation then
    get stacked diagnostics v_error = message_text;
    if v_error <> 'AGENT_B_CANONICAL_COVERAGE_MISMATCH'
    then raise exception 'unexpected SQL rejection: %',v_error; end if;
    raise notice 'PASS: SOURCE COVERAGE MISMATCH THREW WITHIN CANONICAL BOOKING TRANSACTION';
  end;

  select count(*) into v_after_policies from public.policies;
  select count(*) into v_after_vehicles from public.vehicles;
  select count(*) into v_after_premiums from public.policy_premium_details;
  if v_after_policies <> v_before_policies
     or v_after_vehicles <> v_before_vehicles
     or v_after_premiums <> v_before_premiums
     or exists(select 1 from public.policies where policy_no = '2230003126P100000006')
     or exists(select 1 from public.vehicles where chassis_no = 'SYNTHCHASSIS000006')
  then raise exception 'FAIL: wrong CPA caused partial commit after exception'; end if;
  raise notice 'PASS: complete rollback of policy, vehicle, financial rows on incorrect persisted CPA expiry';

  -- Negative source tampering must reject BEFORE canonical policy creation.
  begin
    perform public.agent_b_isolated_bundled_atomic_booking(
      public.agent_b_synthetic_booking_payload(6),
      jsonb_set(v_expected,'{cpa_end}','"2029-11-23"'::jsonb)
    );
    raise exception 'source tampering wrongly accepted';
  exception when check_violation then
    get stacked diagnostics v_error = message_text;
    if v_error <> 'AGENT_B_SOURCE_CONTRACT_NOT_CERTIFIED' then raise; end if;
  end;
  if exists(select 1 from public.policies where policy_no = '2230003126P100000006')
  then raise exception 'tampered source created policy'; end if;
  raise notice 'PASS: source contract tamper rejected before transaction write';
end $$;
