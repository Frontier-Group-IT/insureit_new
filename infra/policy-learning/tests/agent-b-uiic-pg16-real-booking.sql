-- Actual public.onboard_motor_policy(jsonb) transaction proof using the repository's
-- initial schema, policy onboarding v2 and unregistered-vehicle migrations.
-- Four SYNTHETIC cases are shaped after source-verified Agent B premiums.
-- This is a disposable runner DB, never production or any Supabase project.
\set ON_ERROR_STOP on
insert into public.insurance_companies(id,name) values
 ('99999999-9999-4999-8999-999999999999','SYNTHETIC United India');
do $$
declare i integer; cid uuid;
begin
 for i in 1..6 loop
  cid := ('11111111-1111-4111-8111-'||lpad(i::text,12,'0'))::uuid;
  insert into public.customers
    (id,customer_code,contact_name,phone,customer_type,status)
  values(cid,'TEST-CUST-'||i,'SYNTHETIC INSURED '||i,
    '900000000'||i,'individual','active');
 end loop;
end $$;

-- Helper only in the throwaway GitHub Actions database. Booking remains the
-- unmodified public.onboard_motor_policy(jsonb) function from migrations.
create function public.agent_b_synthetic_booking_payload(i integer,
  customer_override uuid default null) returns jsonb
language plpgsql immutable as $$
declare
  c uuid:=coalesce(customer_override,('11111111-1111-4111-8111-'||lpad(i::text,12,'0'))::uuid);
  unreg boolean:=i IN (4,6);
  od numeric:=case when unreg then 26701 else 0 end;
  tp numeric:=case when unreg then 10790 else 714 end;
  cpa numeric:=case when unreg then 325 else 0 end;
begin
 return jsonb_build_object(
 'customer',jsonb_build_object('name','SYNTHETIC INSURED '||case when customer_override is null then i else 5 end,
      'phone','900000000'||case when customer_override is null then i else 5 end),
 'resolution',jsonb_build_object('selectedCustomerId',c),
 'vehicle',jsonb_build_object(
    'registrationMode',case when unreg then 'unregistered' else 'registered' end,
    'registrationNumber',case when unreg then '' else 'MH12AB100'||i end,
    'registrationStatus',case when unreg then 'registration_pending' else 'registered' end,
    'classCode',case when unreg then 'PCP' else 'TWP' end,
    'classDescription',case when unreg then 'Private Car' else 'Two Wheeler' end,
    'make',case when unreg then 'SYNTH CAR' else 'SYNTH MOTO' end,
    'model','SYNTHETIC MODEL '||i,'fuelType','Petrol',
    'manufacturingYear','2026','engineCapacity','110',
    'chassisNumber','SYNTHCHASSIS00000'||i,
    'engineNumber','SYNTHENGINE00000'||i),
 'policy',jsonb_build_object(
    'insuranceCompanyId','99999999-9999-4999-8999-999999999999',
    'policyNumber','2230003126P10000000'||i,
    'policyType',case when unreg then 'Bundled' else 'Third-Party Only' end,
    'idv',case when unreg then '1700516' else '0' end,
    'validFrom','2026-11-24','validUpto','2027-11-23',
    'tpValidUpto',case when unreg then '2029-11-23' else '2027-11-23' end,
    'issuanceDate','2026-11-23','businessLine','Motor'),
 'premium',jsonb_build_object('od',od,'tp',tp,'cpa',cpa,'cpaOpted',unreg),
 'payin',jsonb_build_object('basis','NET','odPercent',0,'tpPercent',0,'scheme',0),
 'payout',jsonb_build_object('odPercent',0,'tpPercent',0,'retention',0),
 'billing',jsonb_build_object('status','Unbilled')
 );
end $$;

do $$
declare i integer; result jsonb; p record; v record;
begin
 for i in 1..4 loop
  -- Invoke exactly the real, migration-installed onboarding function.
  result := public.onboard_motor_policy(public.agent_b_synthetic_booking_payload(i));
  if result->>'ok' <> 'true' then raise exception 'positive booking % failed', i; end if;
  select p0.id,p0.customer_id,p0.vehicle_id,p0.policy_no,p0.policy_type,
      p0.insured_declared_value,p0.start_date,p0.end_date,
      p0.od_valid_upto,p0.tp_valid_upto,p0.cpa_valid_upto,
      d.od_premium,d.tp_premium,d.cpa_amount,d.net_premium,d.gst_amount,d.gross_premium
    into p from public.policies p0
      join public.policy_premium_details d on d.policy_id=p0.id
    where p0.id=(result->>'policyId')::uuid;
  if not found then raise exception 'policy transaction % lacked premiums',i; end if;
  if p.customer_id<>('11111111-1111-4111-8111-'||lpad(i::text,12,'0'))::uuid
      or p.policy_no<>'2230003126P10000000'||i
      or p.start_date<>'2026-11-24'::date
      or p.end_date<>'2027-11-23'::date
  then raise exception 'canonical identity/policy dates mismatch %',i;end if;
  if i<4 and (p.od_premium<>0 or p.tp_premium<>714 or p.cpa_amount<>0
       or p.net_premium<>714 or p.insured_declared_value<>0)
  then raise exception 'third-party CPA/OD/TP wrong %',i;end if;
  if i=4 and (p.od_premium<>26701 or p.tp_premium<>10790 or p.cpa_amount<>325
    or p.net_premium<>37816 or p.insured_declared_value<>1700516
    or abs(p.gross_premium-44623)>.5)
  then raise exception 'bundled CPA duplicate or premium wrong';end if;
  -- Current production bundled trigger hardcodes CPA validity to the TP term,
  -- contrary to this United India original PDF's independently printed 1yr CPA.
  -- We observe and HOLD this mismatch, not mislabel it a correct booking.
  if i=4 then
    if p.od_valid_upto<>'2027-11-23'::date
        or p.tp_valid_upto<>'2029-11-23'::date
        or p.cpa_valid_upto<>'2029-11-23'::date
    then raise exception 'unexpected bundled validity trigger behavior'; end if;
    raise notice 'BLOCKER CONFIRMED: actual bundled trigger persisted 3yr CPA instead of source 1yr; automatic boarding must remain blocked';
  end if;
  select * into v from public.vehicles where id=p.vehicle_id;
  if not found or v.customer_id<>p.customer_id
    then raise exception 'canonical vehicle identity mismatch %',i;end if;
  if i=4 and (v.vehicle_no_normalized is not null
      or v.registration_status<>'registration_pending'
      or v.chassis_no<>'SYNTHCHASSIS000004')
  then raise exception 'NEW/chassis status invented registration';end if;
  if i<4 and v.vehicle_no_normalized<>'MH12AB100'||i
  then raise exception 'registered vehicle plate mismatch %',i;end if;
 end loop;
 if (select count(*) from public.policies)<>4
   then raise exception 'four distinct policies not persisted';end if;
 raise notice 'PASS: real onboard_motor_policy created four synthetic policy/customer/vehicle/premium records';
end $$;

-- The unique existing policy constraint blocks booking the same policy twice.
do $$
begin
 begin
  perform public.onboard_motor_policy(public.agent_b_synthetic_booking_payload(1));
  raise exception 'duplicate unexpectedly booked';
 exception
  when unique_violation then
    raise notice 'PASS: duplicate policy SQL constraint rejected';
 end;
 if (select count(*) from public.policies)<>4 then
   raise exception 'duplicate rollback left a policy';
 end if;
end $$;

-- A new insured trying to reuse another customer's registration must fail,
-- not silently transfer ownership or create another policy.
do $$
begin
 begin
  perform public.onboard_motor_policy(
   public.agent_b_synthetic_booking_payload(1,'11111111-1111-4111-8111-000000000005'));
  raise exception 'ownership collision unexpectedly booked';
 exception when raise_exception then
  if sqlerrm not like 'OWNERSHIP_CONFLICT:%' then raise; end if;
  raise notice 'PASS: ownership conflict blocked without transfer';
 end;
 if (select count(*) from public.policies)<>4 then
   raise exception 'ownership refusal created policy';
 end if;
end $$;

-- The actual repository coverage trigger must prevent a new overlapping
-- same-vehicle policy even with a DIFFERENT insurer policy number.
do $$
declare changed jsonb;
begin
 begin
  changed := jsonb_set(public.agent_b_synthetic_booking_payload(1),
    '{policy,policyNumber}','"SYNTHETIC-NON-DUPLICATE-NEW-NUMBER"'::jsonb);
  perform public.onboard_motor_policy(changed);
  raise exception 'overlap unexpectedly allowed';
 exception when unique_violation then
  if sqlerrm not like 'POLICY_COVERAGE_OVERLAP:%'
    then raise exception 'wrong uniqueness guard: %',sqlerrm; end if;
  raise notice 'PASS: canonical same-vehicle overlapping coverage trigger rejects different policy numbers';
 end;
 if (select count(*) from public.policies)<>4 then
   raise exception 'overlap guard left unauthorized policy';
 end if;
end $$;

-- The bundled NEW chassis is also a canonical vehicle identity; a second
-- independently-numbered bundled policy cannot bypass overlap via a blank plate.
do $$
declare changed jsonb;
begin
 begin
  changed := jsonb_set(public.agent_b_synthetic_booking_payload(4),
    '{policy,policyNumber}','"SYNTHETIC-SECOND-BUNDLED"'::jsonb);
  perform public.onboard_motor_policy(changed);
  raise exception 'NEW chassis overlap unexpectedly allowed';
 exception when unique_violation then
  if sqlerrm not like 'POLICY_COVERAGE_OVERLAP:%'
    then raise exception 'wrong bundled overlap guard: %',sqlerrm; end if;
  raise notice 'PASS: NEW/unregistered chassis-only vehicle cannot duplicate active bundled policy';
 end;
 if (select count(*) from public.policies)<>4 then
   raise exception 'NEW chassis overlap inserted policy';
 end if;
end $$;

-- Real grant/RLS shape: non-service users have no direct RPC execute privilege.
do $$
begin
 if has_function_privilege('anon','public.onboard_motor_policy(jsonb)','EXECUTE')
 or has_function_privilege('authenticated','public.onboard_motor_policy(jsonb)','EXECUTE')
 or not has_function_privilege('service_role','public.onboard_motor_policy(jsonb)','EXECUTE')
 then raise exception 'canonical authorization grants incorrect'; end if;
 raise notice 'PASS: service_role-only RPC execution privileges';
end $$;
-- Query actual persisted rows; do not output names, VIN or policy numbers.
select 'TRANSACTION_VERIFIED' as result,count(*) as total_booked,
 count(*) filter (where policy_type='Third-Party Only') as motorcycle_tp,
 count(*) filter (where policy_type='Bundled') as bundled
from public.policies;
