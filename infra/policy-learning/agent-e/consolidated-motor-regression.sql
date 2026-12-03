\set ON_ERROR_STOP on
-- One real Motor finalizer SQL definition containing BOTH exact Agent A gates.
-- Entire run is disposable PG16. Synthetic customer/doc bytes and permission adapter.
SELECT set_config('request.jwt.claim.role','service_role',false);
SET ROLE service_role;
DO $claims$
DECLARE v uuid; revised integer;
BEGIN
 v:=public.claim_ai_iffco_797e39_recovery_v1(
  '44444444-4444-4444-8444-444444444444',
  '22222222-2222-4222-8222-222222222223',
  repeat('a',64),repeat('b',64),1);
 IF v IS DISTINCT FROM '11111111-1111-4111-8111-111111111112'::uuid THEN
   RAISE EXCEPTION 'IFFCO claim rejected in same-db combined finalizer';
 END IF;
 revised:=public.repair_ai_tata_8d0360_bh_draft_v1(
  '44444444-4444-4444-8444-444444444444',
  '22222222-2222-4222-8222-222222222222',
  repeat('a',64),repeat('b',64),1);
 IF revised<>2 THEN RAISE EXCEPTION 'Tata BH repair CAS rejected in combined DB'; END IF;
 v:=public.claim_ai_tata_8d0360_bh_recovery_v1(
  '44444444-4444-4444-8444-444444444444',
  '22222222-2222-4222-8222-222222222222',
  repeat('a',64),repeat('b',64),2);
 IF v IS DISTINCT FROM '11111111-1111-4111-8111-111111111111'::uuid THEN
   RAISE EXCEPTION 'Tata third-stage claim rejected in combined DB';
 END IF;
END $claims$;
RESET ROLE;

-- First booking must commit; second must use the SAME function body without CREATE OR REPLACE.
DO $iffco$
DECLARE r jsonb;
BEGIN
 r:=public.finalize_policy_intake_motor_v1(
 '11111111-1111-4111-8111-111111111112',
 '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},
 "customer":{"name":"Synthetic Insured","phone":"9876543210"},
 "vehicle":{"registrationMode":"unregistered","classCode":"MISD","classDescription":"Miscellaneous Class D","chassisNumber":"SYNTHCHASSIS123","engineNumber":"SYNTHENGINE123","make":"JCB","model":"3DX","fuelType":"Diesel","manufacturingYear":"2025","capacity":"3800","rtoState":"MP"},
 "premium":{"od":4845,"tp":7367,"cpaOpted":true,"cpa":330},
 "policy":{"policyNumber":"IFFCO-TEST-001","policyType":"Package","insuranceCompanyId":"33333333-3333-4333-8333-333333333333","validFrom":"2026-12-01","validUpto":"2027-11-30","issuanceDate":"2026-12-01","idv":"550000","businessLine":"Motor","leadSource":"Test partner","intermediaryType":"partner","intermediaryCode":"SYNTHETIC-PARTNER","rmName":"Test RM"}}',1);
 IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'IFFCO combined booking failed'; END IF;
END $iffco$;

DO $tata$
DECLARE r jsonb;
BEGIN
 r:=public.finalize_policy_intake_motor_v1(
 '11111111-1111-4111-8111-111111111111',
 '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},
 "customer":{"name":"Synthetic Customer","phone":"9876543210"},
 "vehicle":{"registrationMode":"registered","registrationNumber":"25BH1812T","classCode":"PCP","classDescription":"Private Car","chassisNumber":"SYNTH123456789","engineNumber":"SYNTH987654321","make":"Tata Motors","model":"Synthetic Car","fuelType":"Petrol","manufacturingYear":"2025","capacity":"1199","rtoState":"MP"},
 "premium":{"od":1000,"tp":0,"cpaOpted":false,"cpa":0},
 "policy":{"policyNumber":"TATA-TEST-001","policyType":"SAOD","insuranceCompanyId":"33333333-3333-4333-8333-333333333333","issuanceDate":"2026-11-30","validFrom":"2026-12-16","validUpto":"2027-12-15","idv":"250000","businessLine":"Motor","leadSource":"Test partner","intermediaryType":"partner","intermediaryCode":"SYNTHETIC-PARTNER","rmName":"Test RM"}}',2);
 IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'Tata combined booking failed'; END IF;
END $tata$;

DO $verify$
BEGIN
 IF (SELECT count(*) FROM public.policies)<>2 OR
    (SELECT count(*) FROM public.customers)<>2 OR
    (SELECT count(*) FROM public.vehicles)<>2 OR
    (SELECT count(*) FROM public.policy_documents)<>2 OR
    (SELECT count(*) FROM public.policy_premium_details)<>2 OR
    (SELECT count(*) FROM public.policy_party_snapshots)<>2 OR
    (SELECT count(*) FROM public.policy_payin_details)<>2 OR
    (SELECT count(*) FROM public.policy_payin_bills)<>2 OR
    (SELECT count(*) FROM public.policy_intermediary_payouts)<>2 OR
    (SELECT count(*) FROM public.policy_intake_requests WHERE status='completed' AND final_policy_id IS NOT NULL)<>2 OR
    (SELECT count(*) FROM public.policy_intake_onboarding_drafts)<>0
 THEN RAISE EXCEPTION 'combined finalizer related records or drafts mismatch'; END IF;
 IF (SELECT count(*) FROM public.policy_premium_details WHERE od_premium=4845 AND tp_premium=7367 AND cpa_amount=330 AND net_premium=12542)<>1
 OR (SELECT count(*) FROM public.policy_premium_details WHERE od_premium=1000 AND tp_premium=0 AND cpa_amount=0 AND net_premium=1000)<>1
 OR (SELECT count(*) FROM public.policies WHERE policy_no_normalized='TATATEST001' AND issuance_date=DATE '2026-11-30')<>1
 THEN RAISE EXCEPTION 'combined finalizer exact source finance or signed date mismatch'; END IF;
 IF (SELECT count(*) FROM public.policy_intake_ai_iffco_797e39_recovery WHERE state='booked' AND policy_id IS NOT NULL)<>1
 OR (SELECT count(*) FROM public.policy_intake_ai_tata_8d0360_bh_recovery WHERE state='booked' AND policy_id IS NOT NULL)<>1
 OR (SELECT count(*) FROM public.policy_intake_ai_auto_booking_attempts WHERE state='review_required' AND policy_id IS NULL)<>2
 OR (SELECT count(*) FROM public.policy_intake_ai_tata_bh_repair_attempts WHERE state='review_required' AND policy_id IS NULL)<>1
 THEN RAISE EXCEPTION 'combined finalizer altered immutable terminal ledgers'; END IF;
END $verify$;

-- Repeated booking, forged actor and stale revision must not create another policy.
DO $negative$
BEGIN
 BEGIN
   PERFORM public.finalize_policy_intake_motor_v1(
    '11111111-1111-4111-8111-111111111112',
    '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',1);
   RAISE EXCEPTION 'unexpected duplicate finalization';
 EXCEPTION WHEN OTHERS THEN
   IF SQLERRM='unexpected duplicate finalization' THEN RAISE; END IF;
 END;
 BEGIN
   PERFORM public.finalize_policy_intake_motor_v1(
    '11111111-1111-4111-8111-111111111111',
    '{"meta":{"requestedBy":"55555555-5555-4555-8555-555555555555"}}',1);
   RAISE EXCEPTION 'unexpected stale/forged finalization';
 EXCEPTION WHEN OTHERS THEN
   IF SQLERRM='unexpected stale/forged finalization' THEN RAISE; END IF;
 END;
 IF (SELECT count(*) FROM public.policies)<>2 THEN RAISE EXCEPTION 'duplicate or forged attempted booking leaked';END IF;
END $negative$;
SELECT count(*) AS consolidated_motor_committed_policy_count FROM public.policies;
\echo 'PASS: exact two pinned Agent A paths in ONE composed Motor SQL finalizer, synthetic source/auth; no production authorization'
