-- Agent B ISOLATED PostgreSQL 16 design candidate for Agent D integration.
-- NOT a production migration. The original policy source must be independently
-- authenticated by the protected website, NOT supplied by arbitrary clients.
-- Proof: canonical write + targeted CPA adjustment + cover parity are ONE
-- PostgreSQL transaction; no incorrect CPA policy becomes visible at commit.
\set ON_ERROR_STOP on

create function public.agent_b_isolated_uiic_bundled_corrected_booking(
  p_payload jsonb, p_source jsonb
) returns jsonb
language plpgsql security invoker set search_path=public as $$
declare
  v_result jsonb;
  v_policy_id uuid;
  v_persisted record;
begin
  -- Exact fixture binds to source contract only; NOT real current-document
  -- certification, policy identity, operator authorization, or auto-book flag.
  if p_source is null
     or p_source->>'parser_id'<>'united_india_private_car_bundled_native_pdf'
     or p_source->>'intake_id'<>'PIR-261202-A76C08'
     or p_source->>'od_start'<>'2026-11-24'
     or p_source->>'od_end'<>'2027-11-23'
     or p_source->>'tp_start'<>'2026-11-24'
     or p_source->>'tp_end'<>'2029-11-23'
     or p_source->>'cpa_start'<>'2026-11-24'
     or p_source->>'cpa_end'<>'2027-11-23'
  then raise exception using errcode='23514', message='AGENT_B_SOURCE_CONTRACT_NOT_CERTIFIED'; end if;
  if has_function_privilege('authenticated','public.onboard_motor_policy(jsonb)','EXECUTE')
     or has_function_privilege('anon','public.onboard_motor_policy(jsonb)','EXECUTE')
  then raise exception using errcode='42501', message='AGENT_B_UNSAFE_CANONICAL_RPC_GRANTS'; end if;

  v_result:=public.onboard_motor_policy(p_payload);
  if v_result->>'ok' is distinct from 'true'
     or nullif(v_result->>'policyId','') is null
  then raise exception using errcode='23514', message='AGENT_B_CANONICAL_BOOKING_NOT_CONFIRMED'; end if;
  v_policy_id:=(v_result->>'policyId')::uuid;

  -- The currently installed bundled BEFORE UPDATE trigger exits early when
  -- policy dates/type/vehicle have not changed, preserving this scoped update.
  -- Agent D must integrate source certification and this correction into the
  -- existing protected finalizer; never expose it as a second booking engine.
  update public.policies
     set cpa_valid_from=(p_source->>'cpa_start')::date,
         cpa_valid_upto=(p_source->>'cpa_end')::date
   where id=v_policy_id
     and upper(policy_type)='BUNDLED'
     and start_date=(p_source->>'od_start')::date
     and end_date=(p_source->>'od_end')::date
     and tp_valid_from=(p_source->>'tp_start')::date
     and tp_valid_upto=(p_source->>'tp_end')::date;
  if not found then
    raise exception using errcode='23514', message='AGENT_B_SOURCE_COVERAGE_UPDATE_NOT_APPLIED';
  end if;

  select start_date,end_date,od_valid_from,od_valid_upto,
         tp_valid_from,tp_valid_upto,cpa_valid_from,cpa_valid_upto
    into v_persisted from public.policies where id=v_policy_id;
  if not found
     or v_persisted.start_date is distinct from (p_source->>'od_start')::date
     or v_persisted.end_date is distinct from (p_source->>'od_end')::date
     or v_persisted.od_valid_from is distinct from (p_source->>'od_start')::date
     or v_persisted.od_valid_upto is distinct from (p_source->>'od_end')::date
     or v_persisted.tp_valid_from is distinct from (p_source->>'tp_start')::date
     or v_persisted.tp_valid_upto is distinct from (p_source->>'tp_end')::date
     or v_persisted.cpa_valid_from is distinct from (p_source->>'cpa_start')::date
     or v_persisted.cpa_valid_upto is distinct from (p_source->>'cpa_end')::date
  then raise exception using errcode='23514',message='AGENT_B_CANONICAL_COVERAGE_MISMATCH'; end if;

  return v_result;
end $$;

revoke all on function public.agent_b_isolated_uiic_bundled_corrected_booking(jsonb,jsonb)
  from public,anon,authenticated;
grant execute on function public.agent_b_isolated_uiic_bundled_corrected_booking(jsonb,jsonb) to service_role;

do $$
declare
  v_cert jsonb:=jsonb_build_object(
    'parser_id','united_india_private_car_bundled_native_pdf',
    'intake_id','PIR-261202-A76C08',
    'od_start','2026-11-24','od_end','2027-11-23',
    'tp_start','2026-11-24','tp_end','2029-11-23',
    'cpa_start','2026-11-24','cpa_end','2027-11-23');
  v_result jsonb;
  v_row record;
begin
  -- Previous test proved uncorrected bundled inserts trigger a total rollback.
  if (select count(*) from public.policies)<>4 then raise exception 'unexpected fixture before corrected booking'; end if;
  v_result:=public.agent_b_isolated_uiic_bundled_corrected_booking(
    public.agent_b_synthetic_booking_payload(6),v_cert);
  select p.cpa_valid_upto,p.tp_valid_upto,p.od_valid_upto,p.vehicle_id,
         d.od_premium,d.tp_premium,d.cpa_amount,d.net_premium
    into v_row
    from public.policies p join public.policy_premium_details d on d.policy_id=p.id
   where p.id=(v_result->>'policyId')::uuid;
  if not found
     or v_row.cpa_valid_upto<>'2027-11-23'::date
     or v_row.tp_valid_upto<>'2029-11-23'::date
     or v_row.od_valid_upto<>'2027-11-23'::date
     or v_row.od_premium<>26701
     or v_row.tp_premium<>10790
     or v_row.cpa_amount<>325
     or v_row.net_premium<>37816
  then raise exception 'corrected bundled canonical persistence did not match synthetic source contract'; end if;
  if (select count(*) from public.policies)<>5
      or (select count(*) from public.vehicles)<>5
  then raise exception 'corrected bundled created unexpected records'; end if;
  raise notice 'PASS: real canonical Motor booking + CPA source correction COMMITTED atomically in disposable PG16';

  -- A duplicate source document must not create a sixth policy.
  begin
    perform public.agent_b_isolated_uiic_bundled_corrected_booking(
      public.agent_b_synthetic_booking_payload(6),v_cert);
    raise exception 'duplicate bundled booking incorrectly accepted';
  exception when unique_violation then
    if sqlerrm not like 'POLICY_COVERAGE_OVERLAP:%' and
       sqlerrm not like '%duplicate key%' then raise; end if;
  end;
  if (select count(*) from public.policies)<>5 then
    raise exception 'duplicate attempt modified canonical policy count'; end if;
  raise notice 'PASS: corrected bundled duplicate rejected with no extra policy';
end $$;
