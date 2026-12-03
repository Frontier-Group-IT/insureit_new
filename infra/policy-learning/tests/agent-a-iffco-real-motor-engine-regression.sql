\set ON_ERROR_STOP on
-- Actual source functions:
-- public.onboard_motor_policy -> _onboard_motor_policy_unchecked ->
-- onboard_motor_policy_commercial_status_v2 + apply_motor_flat_partner_payout_v1
-- plus exact current public.finalize_policy_intake_motor_v1.
-- Authentication provider and permission catalog are synthetic; DATA synthetic.
select set_config('request.jwt.claim.role','service_role',false);
set role service_role;
do $$declare id uuid;begin
 id:=public.claim_ai_iffco_797e39_recovery_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1);
 if id is distinct from '11111111-1111-4111-8111-111111111111'::uuid then
  raise exception 'IFFCO exact claim denied in real commercial fixture';end if;
end$$;
reset role;

-- Active authorization and original source/financial checks still fail closed.
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1(
   '11111111-1111-4111-8111-111111111111',
   '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},
     "customer":{"name":"Synthetic Insured","phone":"123"},
     "vehicle":{"registrationMode":"unregistered","classCode":"MISD",
     "chassisNumber":"SYNTHCHASSIS123","engineNumber":"SYNTHENGINE123"},
     "premium":{"od":4845,"tp":7367,"cpaOpted":true,"cpa":330},
     "policy":{"policyNumber":"IFFCO-TEST-001","policyType":"Package",
     "insuranceCompanyId":"33333333-3333-4333-8333-333333333333",
     "validFrom":"2026-12-01","validUpto":"2027-11-30",
     "issuanceDate":"2026-12-01"}}',1);
  raise exception 'invalid phone accepted by real engine';
 exception when others then
  if SQLERRM='invalid phone accepted by real engine' then raise;end if;
  if SQLERRM not like '%valid 10 digit phone%' then raise;end if;
 end;
 if (select count(*) from public.customers)<>0
 or (select count(*) from public.vehicles)<>0
 or (select count(*) from public.policies)<>0 then
  raise exception 'invalid phone generated partial customer/vehicle/policy';end if;
end$$;

do $$declare result jsonb;begin
 result:=public.finalize_policy_intake_motor_v1(
 '11111111-1111-4111-8111-111111111111',
 '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},
 "customer":{"name":"Synthetic Insured","phone":"9876543210"},
 "vehicle":{"registrationMode":"unregistered","classCode":"MISD",
 "classDescription":"Miscellaneous Class D","chassisNumber":"SYNTHCHASSIS123",
 "engineNumber":"SYNTHENGINE123","make":"JCB","model":"3DX",
 "fuelType":"Diesel","manufacturingYear":"2025","capacity":"3800","rtoState":"MP"},
 "premium":{"od":4845,"tp":7367,"cpaOpted":true,"cpa":330},
 "policy":{"policyNumber":"IFFCO-TEST-001","policyType":"Package",
 "insuranceCompanyId":"33333333-3333-4333-8333-333333333333",
 "validFrom":"2026-12-01","validUpto":"2027-11-30",
 "issuanceDate":"2026-12-01","idv":"550000","businessLine":"Motor",
 "leadSource":"Test partner","intermediaryType":"partner",
 "intermediaryCode":"SYNTHETIC-PARTNER","rmName":"Test RM"}}',1);
 if result->>'ok'<>'true' then raise exception 'real Motor engine returned not ok';end if;
 if (select count(*) from public.customers)<>1 then raise exception 'real customer create absent';end if;
 if (select count(*) from public.vehicles)<>1 then raise exception 'real vehicle create absent';end if;
 if (select count(*) from public.policies)<>1 then raise exception 'real policy create absent';end if;
 if (select count(*) from public.policy_party_snapshots)<>1 then raise exception 'real party snapshot absent';end if;
 if (select count(*) from public.policy_premium_details)<>1 then raise exception 'real premium row absent';end if;
 if (select count(*) from public.policy_payin_details)<>1 then raise exception 'real payin row absent';end if;
 if (select count(*) from public.policy_payin_bills)<>1 then raise exception 'real payin bill absent';end if;
 if (select count(*) from public.policy_intermediary_payouts)<>1 then raise exception 'real payout row absent';end if;
 if (select count(*) from public.policy_documents)<>1 then raise exception 'real policy-copy link absent';end if;
 if (select net_premium from public.policy_premium_details)<>12542 then
  raise exception 'net premium and CPA split invalid';end if;
 if (select cpa_amount from public.policy_premium_details)<>330
 or (select od_premium from public.policy_premium_details)<>4845
 or (select tp_premium from public.policy_premium_details)<>7367 then
  raise exception 'real premium components invalid';end if;
 if (select status from public.policy_intake_requests)<>'completed' then
  raise exception 'intake not completed';end if;
 if (select count(*) from public.policy_intake_onboarding_drafts)<>0 then
  raise exception 'draft not cleared';end if;
 if (select state from public.policy_intake_ai_iffco_797e39_recovery)<>'booked' then
  raise exception 'claim not atomically completed';end if;
 if (select state from public.policy_intake_ai_auto_booking_attempts)<>'review_required'
 or (select policy_id from public.policy_intake_ai_auto_booking_attempts) is not null
 then raise exception 'old terminal booking attempt changed';end if;
end$$;
\echo 'PASS: EXACT production Motor commercial/payout/customer/vehicle functions + real finalizer; synthetic auth and source'
