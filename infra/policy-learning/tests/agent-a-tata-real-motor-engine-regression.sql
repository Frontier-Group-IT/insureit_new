\set ON_ERROR_STOP on
-- Exact production Motor customer, vehicle, premium, commercial and wrapper
-- SQL on disposable PostgreSQL, with synthetic authorization/data only.
select set_config('request.jwt.claim.role','service_role',false);
set role service_role;
do $$declare v_rev integer;v_claim uuid;begin
 v_rev:=public.repair_ai_tata_8d0360_bh_draft_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1);
 if v_rev<>2 then raise exception 'Tata real engine BH CAS repair failed';end if;
 v_claim:=public.claim_ai_tata_8d0360_bh_recovery_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),2);
 if v_claim is distinct from '11111111-1111-4111-8111-111111111111'::uuid then
  raise exception 'Tata third-stage claim denied';end if;
end$$;
reset role;

do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1(
   '11111111-1111-4111-8111-111111111111',
   '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},
     "customer":{"name":"Synthetic Customer","phone":"9876543210"},
     "vehicle":{"registrationMode":"registered","registrationNumber":"",
     "classCode":"PCP","chassisNumber":"SYNTH123456789","engineNumber":"SYNTH987654321"},
     "premium":{"od":1000,"tp":0,"cpaOpted":false,"cpa":0},
     "policy":{"policyNumber":"TATA-TEST-001","policyType":"SAOD",
     "insuranceCompanyId":"33333333-3333-4333-8333-333333333333",
     "issuanceDate":"2026-11-30","validFrom":"2026-12-16","validUpto":"2027-12-15"}}',2);
  raise exception 'Tata empty registration booked';
 exception when others then
  if SQLERRM='Tata empty registration booked' then raise;end if;
  if SQLERRM not like '%Registration number is required%' then raise;end if;
 end;
 if (select count(*) from public.customers)<>0
 or (select count(*) from public.vehicles)<>0
 or (select count(*) from public.policies)<>0 then
  raise exception 'Tata invalid BH input partially committed';end if;
end$$;

do $$declare v_result jsonb;begin
 v_result:=public.finalize_policy_intake_motor_v1(
 '11111111-1111-4111-8111-111111111111',
 '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},
 "customer":{"name":"Synthetic Customer","phone":"9876543210"},
 "vehicle":{"registrationMode":"registered","registrationNumber":"25BH1812T",
 "classCode":"PCP","classDescription":"Private Car",
 "chassisNumber":"SYNTH123456789","engineNumber":"SYNTH987654321",
 "make":"Tata Motors","model":"Synthetic Car","fuelType":"Petrol",
 "manufacturingYear":"2025","capacity":"1199","rtoState":"MP"},
 "premium":{"od":1000,"tp":0,"cpaOpted":false,"cpa":0},
 "policy":{"policyNumber":"TATA-TEST-001","policyType":"SAOD",
 "insuranceCompanyId":"33333333-3333-4333-8333-333333333333",
 "issuanceDate":"2026-11-30","validFrom":"2026-12-16","validUpto":"2027-12-15",
 "idv":"250000","businessLine":"Motor",
 "leadSource":"Test partner","intermediaryType":"partner",
 "intermediaryCode":"SYNTHETIC-PARTNER","rmName":"Test RM"}}',2);
 if v_result->>'ok'<>'true' then raise exception 'real Tata Motor lower engine returned not ok';end if;
 if (select count(*) from public.customers)<>1
 or (select count(*) from public.vehicles)<>1
 or (select count(*) from public.policies)<>1
 or (select count(*) from public.policy_party_snapshots)<>1
 or (select count(*) from public.policy_premium_details)<>1
 or (select count(*) from public.policy_payin_details)<>1
 or (select count(*) from public.policy_payin_bills)<>1
 or (select count(*) from public.policy_intermediary_payouts)<>1
 or (select count(*) from public.policy_documents)<>1
 then raise exception 'Tata real engine missing canonical related records';end if;
 if (select vehicle_no_normalized from public.vehicles)<>'25BH1812T'
 then raise exception 'Tata real engine normalized BH plate lost';end if;
 if (select issuance_date from public.policies)<>'2026-11-30'::date
 then raise exception 'Tata verified signed issuance date overwritten';end if;
 if (select od_premium from public.policy_premium_details)<>1000
 or (select net_premium from public.policy_premium_details)<>1000
 or (select cpa_amount from public.policy_premium_details)<>0
 then raise exception 'Tata real Motor premium incorrect';end if;
 if (select original_issuance_date from public.policy_intake_ai_tata_8d0360_bh_repairs)<>'2026-11-30'
 then raise exception 'Tata original repair evidence changed';end if;
 if (select state from public.policy_intake_ai_tata_8d0360_bh_recovery)<>'booked'
 or (select status from public.policy_intake_requests)<>'completed'
 or (select count(*) from public.policy_intake_onboarding_drafts)<>0 then
  raise exception 'Tata real finalizer did not atomically complete';end if;
 if (select state from public.policy_intake_ai_auto_booking_attempts)<>'review_required'
 or (select state from public.policy_intake_ai_tata_bh_repair_attempts)<>'review_required'
 or (select failure_code from public.policy_intake_ai_tata_bh_repair_attempts)<>'extraction_review'
 then raise exception 'Tata original/second stage terminal histories modified';end if;
end$$;
\echo 'PASS: actual production Tata Motor customer/vehicle/policy/premium/commercial + finalizer; synthetic auth/data'
