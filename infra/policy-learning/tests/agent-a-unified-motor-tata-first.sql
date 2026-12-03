\set ON_ERROR_STOP on
-- BOTH exact source IDs share the SAME Motor finalizer SQL definition.
-- Actual canonical engine, synthetic fixture only; never run in production.
-- Both intakes must reject pre-claim booking, preserving original authorization.
select set_config('request.jwt.claim.role','service_role',false);
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111'::uuid,
    '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',1);
  raise exception 'unclaimed IFFCO booked';
 exception when others then
  if SQLERRM='unclaimed IFFCO booked' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
 begin
  perform public.finalize_policy_intake_motor_v1('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
    '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',1);
  raise exception 'unclaimed TATA booked';
 exception when others then
  if SQLERRM='unclaimed TATA booked' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
set role service_role;
do $$declare a uuid;b uuid;c integer;begin
 a:=public.claim_ai_iffco_797e39_recovery_v1('44444444-4444-4444-8444-444444444444'::uuid,
  '22222222-2222-4222-8222-222222222222'::uuid,repeat('a',64),repeat('b',64),1);
 if a is distinct from '11111111-1111-4111-8111-111111111111'::uuid then raise exception 'IFFCO claim unavailable';end if;
 c:=public.repair_ai_tata_8d0360_bh_draft_v1('44444444-4444-4444-8444-444444444444'::uuid,
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid,repeat('a',64),repeat('b',64),1);
 if c<>2 then raise exception 'Tata source BH CAS repair unavailable';end if;
 b:=public.claim_ai_tata_8d0360_bh_recovery_v1('44444444-4444-4444-8444-444444444444'::uuid,
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid,repeat('a',64),repeat('b',64),2);
 if b is distinct from 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid then raise exception 'Tata third-stage claim unavailable';end if;
end$$;
reset role;
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111'::uuid,
    '{"meta":{"requestedBy":"55555555-5555-4555-8555-555555555555"}}',1);
  raise exception 'iffco wrong actor accepted';
 exception when others then
  if SQLERRM='iffco wrong actor accepted' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111'::uuid,
    '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',2);
  raise exception 'iffco stale CAS accepted';
 exception when others then
  if SQLERRM='iffco stale CAS accepted' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
begin;
update public.policy_intake_documents set is_current=false where id='22222222-2222-4222-8222-222222222222';
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111'::uuid,
    '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',1);
  raise exception 'iffco superseded PDF accepted';
 exception when others then
  if SQLERRM='iffco superseded PDF accepted' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
rollback;
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
    '{"meta":{"requestedBy":"55555555-5555-4555-8555-555555555555"}}',2);
  raise exception 'tata wrong actor accepted';
 exception when others then
  if SQLERRM='tata wrong actor accepted' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
    '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',3);
  raise exception 'tata stale CAS accepted';
 exception when others then
  if SQLERRM='tata stale CAS accepted' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
begin;
update public.policy_intake_documents set is_current=false where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
    '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',2);
  raise exception 'tata superseded PDF accepted';
 exception when others then
  if SQLERRM='tata superseded PDF accepted' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
rollback;
-- Third-stage recovery cannot proceed if the historical Tata BH repair
-- has ceased to be an immutable terminal extraction_review result.
begin;
update public.policy_intake_ai_tata_bh_repair_attempts
 set state='review_required',failure_code='other_review'
 where intake_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',2);
  raise exception 'mutated prior Tata BH stage authorized';
 exception when others then
  if SQLERRM='mutated prior Tata BH stage authorized' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
rollback;
-- Existing registered policy number is never silently reissued.
begin;
insert into public.policies(policy_no_normalized) values('IFFCOTEST001');
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111'::uuid,'{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},"customer":{"name":"Synthetic Insured","phone":"9876543210"},"vehicle":{"registrationMode":"unregistered","classCode":"MISD","chassisNumber":"SYNTHCHASSIS123","engineNumber":"SYNTHENGINE123"},"policy":{"policyNumber":"IFFCO-TEST-001","policyType":"Package","insuranceCompanyId":"33333333-3333-4333-8333-333333333333","validFrom":"2026-12-01","validUpto":"2027-11-30","issuanceDate":"2026-12-01"},"premium":{"od":4845,"tp":7367,"cpaOpted":true,"cpa":330}}'::jsonb,1);
  raise exception 'IFFCO duplicate policy created';
 exception when others then
  if SQLERRM='IFFCO duplicate policy created' then raise;end if;
 end;
 if (select count(*) from public.policies)<>1 then raise exception 'IFFCO duplicate wrote second policy';end if;
end$$;
rollback;
begin;
insert into public.policies(policy_no_normalized) values('TATATEST001');
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,'{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},"customer":{"name":"Synthetic Customer","phone":"9876543210"},"vehicle":{"registrationMode":"registered","registrationNumber":"25BH1812T","classCode":"PCP","chassisNumber":"SYNTH123456789","engineNumber":"SYNTH987654321"},"policy":{"policyNumber":"TATA-TEST-001","policyType":"SAOD","insuranceCompanyId":"33333333-3333-4333-8333-333333333333","validFrom":"2026-12-16","validUpto":"2027-12-15","issuanceDate":"2026-11-30"},"premium":{"od":1000,"tp":0,"cpaOpted":false,"cpa":0}}'::jsonb,2);
  raise exception 'TATA duplicate policy created';
 exception when others then
  if SQLERRM='TATA duplicate policy created' then raise;end if;
 end;
 if (select count(*) from public.policies)<>1 then raise exception 'TATA duplicate wrote second policy';end if;
end$$;
rollback;
-- Existing vehicle owner conflict must not silently transfer ownership.
begin;
insert into public.vehicles(chassis_no,customer_id) values('SYNTHCHASSIS123','55555555-5555-4555-8555-555555555555'::uuid);
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111'::uuid,'{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},"customer":{"name":"Synthetic Insured","phone":"9876543210"},"vehicle":{"registrationMode":"unregistered","classCode":"MISD","chassisNumber":"SYNTHCHASSIS123","engineNumber":"SYNTHENGINE123"},"policy":{"policyNumber":"IFFCO-TEST-001","policyType":"Package","insuranceCompanyId":"33333333-3333-4333-8333-333333333333","validFrom":"2026-12-01","validUpto":"2027-11-30","issuanceDate":"2026-12-01"},"premium":{"od":4845,"tp":7367,"cpaOpted":true,"cpa":330}}'::jsonb,1);
  raise exception 'IFFCO different-owner vehicle transferred';
 exception when others then
  if SQLERRM='IFFCO different-owner vehicle transferred' then raise;end if;
  if SQLERRM not like 'OWNERSHIP_CONFLICT:%' then raise;end if;
 end;
 if (select customer_id from public.vehicles where chassis_no='SYNTHCHASSIS123')<>'55555555-5555-4555-8555-555555555555'::uuid
 then raise exception 'IFFCO vehicle changed owner';end if;
end$$;
rollback;
begin;
insert into public.vehicles(vehicle_no_normalized,customer_id) values('25BH1812T','55555555-5555-4555-8555-555555555555'::uuid);
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,'{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},"customer":{"name":"Synthetic Customer","phone":"9876543210"},"vehicle":{"registrationMode":"registered","registrationNumber":"25BH1812T","classCode":"PCP","chassisNumber":"SYNTH123456789","engineNumber":"SYNTH987654321"},"policy":{"policyNumber":"TATA-TEST-001","policyType":"SAOD","insuranceCompanyId":"33333333-3333-4333-8333-333333333333","validFrom":"2026-12-16","validUpto":"2027-12-15","issuanceDate":"2026-11-30"},"premium":{"od":1000,"tp":0,"cpaOpted":false,"cpa":0}}'::jsonb,2);
  raise exception 'TATA different-owner vehicle transferred';
 exception when others then
  if SQLERRM='TATA different-owner vehicle transferred' then raise;end if;
  if SQLERRM not like 'OWNERSHIP_CONFLICT:%' then raise;end if;
 end;
 if (select customer_id from public.vehicles where vehicle_no_normalized='25BH1812T')<>'55555555-5555-4555-8555-555555555555'::uuid
 then raise exception 'TATA vehicle changed owner';end if;
end$$;
rollback;
-- Booking tata as #1 through shared authoritative Motor finalizer
do $$declare v jsonb;begin
 v:=public.finalize_policy_intake_motor_v1('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,'{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},"customer":{"name":"Synthetic Customer","phone":"9876543210"},"vehicle":{"registrationMode":"registered","registrationNumber":"25BH1812T","classCode":"PCP","classDescription":"Private Car","chassisNumber":"SYNTH123456789","engineNumber":"SYNTH987654321","make":"Tata Motors","model":"Synthetic Car","fuelType":"Petrol","manufacturingYear":"2025","capacity":"1199","rtoState":"MP"},"premium":{"od":1000,"tp":0,"cpaOpted":false,"cpa":0},"policy":{"policyNumber":"TATA-TEST-001","policyType":"SAOD","insuranceCompanyId":"33333333-3333-4333-8333-333333333333","validFrom":"2026-12-16","validUpto":"2027-12-15","issuanceDate":"2026-11-30","idv":"250000","businessLine":"Motor","leadSource":"Test partner","intermediaryType":"partner","intermediaryCode":"SYNTHETIC-PARTNER","rmName":"Test RM"}}'::jsonb,2);
 if v->>'ok'<>'true' then raise exception 'tata consolidated finalizer failed';end if;
 if (select count(*) from public.policies)<>1
 or (select count(*) from public.customers)<>1
 or (select count(*) from public.vehicles)<>1
 or (select count(*) from public.policy_documents)<>1
 or (select count(*) from public.policy_premium_details)<>1
 or (select count(*) from public.policy_payin_details)<>1
 or (select count(*) from public.policy_intermediary_payouts)<>1
 then raise exception 'tata missing actual Motor commercial rows in combined test';end if;
 if (select state from public.policy_intake_ai_tata_8d0360_bh_recovery where intake_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')<>'booked'
 or (select status from public.policy_intake_requests where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')<>'completed'
 or exists(select 1 from public.policy_intake_onboarding_drafts where intake_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
 then raise exception 'tata not atomically completed by consolidated finalizer';end if;
 if (select state from public.policy_intake_ai_auto_booking_attempts where intake_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')<>'review_required'
 or (select policy_id from public.policy_intake_ai_auto_booking_attempts where intake_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') is not null
 then raise exception 'tata mutated original terminal ledger';end if;
 if (select state from public.policy_intake_ai_tata_bh_repair_attempts where intake_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')<>'review_required'
 or (select failure_code from public.policy_intake_ai_tata_bh_repair_attempts where intake_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')<>'extraction_review'
 then raise exception 'second-stage Tata terminal mutated';end if;
 if (select issuance_date from public.policies where policy_no_normalized='TATATEST001')<>'2026-11-30'::date
 or (select vehicle_no_normalized from public.vehicles where chassis_no='SYNTH123456789')<>'25BH1812T'
 then raise exception 'Tata signed date or BH identity was changed';end if;
end$$;
-- First case cannot consume the other case's authorization or ledger
do $$begin
 if (select state from public.policy_intake_ai_iffco_797e39_recovery where intake_id='11111111-1111-4111-8111-111111111111')<>'claimed'
 or (select status from public.policy_intake_requests where id='11111111-1111-4111-8111-111111111111')<>'in_review'
 then raise exception 'first booking touched other case';end if;
end$$;
-- Booking iffco as #2 through shared authoritative Motor finalizer
do $$declare v jsonb;begin
 v:=public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111'::uuid,'{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},"customer":{"name":"Synthetic Insured","phone":"9876543210"},"vehicle":{"registrationMode":"unregistered","classCode":"MISD","classDescription":"Miscellaneous Class D","chassisNumber":"SYNTHCHASSIS123","engineNumber":"SYNTHENGINE123","make":"JCB","model":"3DX","fuelType":"Diesel","manufacturingYear":"2025","capacity":"3800","rtoState":"MP"},"premium":{"od":4845,"tp":7367,"cpaOpted":true,"cpa":330},"policy":{"policyNumber":"IFFCO-TEST-001","policyType":"Package","insuranceCompanyId":"33333333-3333-4333-8333-333333333333","validFrom":"2026-12-01","validUpto":"2027-11-30","issuanceDate":"2026-12-01","idv":"550000","businessLine":"Motor","leadSource":"Test partner","intermediaryType":"partner","intermediaryCode":"SYNTHETIC-PARTNER","rmName":"Test RM"}}'::jsonb,1);
 if v->>'ok'<>'true' then raise exception 'iffco consolidated finalizer failed';end if;
 if (select count(*) from public.policies)<>2
 or (select count(*) from public.customers)<>2
 or (select count(*) from public.vehicles)<>2
 or (select count(*) from public.policy_documents)<>2
 or (select count(*) from public.policy_premium_details)<>2
 or (select count(*) from public.policy_payin_details)<>2
 or (select count(*) from public.policy_intermediary_payouts)<>2
 then raise exception 'iffco missing actual Motor commercial rows in combined test';end if;
 if (select state from public.policy_intake_ai_iffco_797e39_recovery where intake_id='11111111-1111-4111-8111-111111111111')<>'booked'
 or (select status from public.policy_intake_requests where id='11111111-1111-4111-8111-111111111111')<>'completed'
 or exists(select 1 from public.policy_intake_onboarding_drafts where intake_id='11111111-1111-4111-8111-111111111111')
 then raise exception 'iffco not atomically completed by consolidated finalizer';end if;
 if (select state from public.policy_intake_ai_auto_booking_attempts where intake_id='11111111-1111-4111-8111-111111111111')<>'review_required'
 or (select policy_id from public.policy_intake_ai_auto_booking_attempts where intake_id='11111111-1111-4111-8111-111111111111') is not null
 then raise exception 'iffco mutated original terminal ledger';end if;
 
 if (select od_premium from public.policy_premium_details p join public.policies po on po.id=p.policy_id where po.policy_no_normalized='IFFCOTEST001')<>4845
 or (select tp_premium from public.policy_premium_details p join public.policies po on po.id=p.policy_id where po.policy_no_normalized='IFFCOTEST001')<>7367
 or (select cpa_amount from public.policy_premium_details p join public.policies po on po.id=p.policy_id where po.policy_no_normalized='IFFCOTEST001')<>330
 then raise exception 'IFFCO separated CPA incorrectly booked';end if;
end$$;
do $$begin
 if (select count(*) from public.policies)<>2 or
    (select count(distinct final_policy_id) from public.policy_intake_requests)<>2 or
    (select count(*) from public.policy_intake_ai_auto_booking_attempts where state='review_required')<>2 or
    (select count(*) from public.policy_intake_ai_tata_bh_repair_attempts where state='review_required')<>1
 then raise exception 'cross-intake exact-once or original terminal integrity failure';end if;
end$$;
-- duplicate attempt cannot create third policy
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},"customer":{"name":"Synthetic Customer","phone":"9876543210"},"vehicle":{"registrationMode":"registered","registrationNumber":"25BH1812T","classCode":"PCP","classDescription":"Private Car","chassisNumber":"SYNTH123456789","engineNumber":"SYNTH987654321","make":"Tata Motors","model":"Synthetic Car","fuelType":"Petrol","manufacturingYear":"2025","capacity":"1199","rtoState":"MP"},"premium":{"od":1000,"tp":0,"cpaOpted":false,"cpa":0},"policy":{"policyNumber":"TATA-TEST-001","policyType":"SAOD","insuranceCompanyId":"33333333-3333-4333-8333-333333333333","validFrom":"2026-12-16","validUpto":"2027-12-15","issuanceDate":"2026-11-30","idv":"250000","businessLine":"Motor","leadSource":"Test partner","intermediaryType":"partner","intermediaryCode":"SYNTHETIC-PARTNER","rmName":"Test RM"}}'::jsonb,2);
  raise exception 'repeat booking accepted';
 exception when others then
  if SQLERRM='repeat booking accepted' then raise;end if;
  if SQLERRM not like '%not in review%' and SQLERRM not like '%already finalized%' then raise;end if;
 end;
 if (select count(*) from public.policies)<>2 then raise exception 'duplicate policy generated';end if;
end$$;
\echo 'PASS unified Motor finalizer both cases TATA then IFFCO: actual canonical commercial + atomic ledger'
