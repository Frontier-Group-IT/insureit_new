\set ON_ERROR_STOP on
-- Run AFTER the pinned Agent A IFFCO real-engine regression committed one policy.
-- Independent checks, no function substitutions. All mutations disposable.
select set_config('request.jwt.claim.role','service_role',false);
DO $$
DECLARE p jsonb; r jsonb; n bigint; c bigint; v bigint; before_rows jsonb; after_rows jsonb;
BEGIN
  p := '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},"customer":{"name":"Synthetic UIIC Insured","phone":"9876543211"},"vehicle":{"registrationMode":"registered","registrationNumber":"MP20ZZ9999","classCode":"TW","chassisNumber":"AGENTEUIICCHASSIS","engineNumber":"AGENTEUIICENGINE"},"premium":{"od":0,"tp":714,"cpaOpted":false,"cpa":0},"policy":{"policyNumber":"AGENTE-UIIC-TP-001","policyType":"Third Party","insuranceCompanyId":"33333333-3333-4333-8333-333333333333","validFrom":"2026-12-01","validUpto":"2027-11-30","issuanceDate":"2026-12-01","businessLine":"Motor"}}'::jsonb;
  SELECT count(*) INTO n FROM public.policies;
  SELECT count(*) INTO c FROM public.customers;
  SELECT count(*) INTO v FROM public.vehicles;
  IF n<>1 THEN RAISE EXCEPTION 'expected committed baseline policy'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.policy_premium_details WHERE net_premium=12542 AND od_premium=4845 AND tp_premium=7367 AND cpa_amount=330) THEN RAISE EXCEPTION 'baseline financial components missing'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.policies p JOIN public.customers c ON c.id=p.customer_id JOIN public.vehicles v ON v.id=p.vehicle_id AND v.customer_id=c.id JOIN public.policy_documents d ON d.policy_id=p.id JOIN public.policy_premium_details m ON m.policy_id=p.id) THEN RAISE EXCEPTION 'baseline linked records absent'; END IF;
  RAISE NOTICE 'PASS committed IFFCO baseline, identity links and exact net/OD/TP/CPA';
  -- Trusted-server rejection; real wrapper checks JWT role (synthetic JWT provider).
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  BEGIN
    PERFORM public.onboard_motor_policy_commercial_status_v2(p);
    RAISE EXCEPTION 'TEST_UNEXPECTED_ACCEPT';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%trusted server workflow%' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.jwt.claim.role','service_role',true);
  BEGIN
    PERFORM public.onboard_motor_policy_commercial_status_v2(jsonb_set(p,'{meta,requestedBy}','"55555555-5555-4555-8555-555555555555"'));
    RAISE EXCEPTION 'TEST_UNEXPECTED_ACCEPT';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%Active portal profile%' THEN RAISE; END IF;
  END;
  -- Existing unregistered vehicle belongs to different customer. Customer insertion must roll back.
  BEGIN
    PERFORM public.onboard_motor_policy_commercial_status_v2(p || '{"vehicle":{"registrationMode":"unregistered","classCode":"MISD","chassisNumber":"SYNTHCHASSIS123","engineNumber":"SYNTHENGINE123"}}'::jsonb);
    RAISE EXCEPTION 'TEST_UNEXPECTED_ACCEPT';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'OWNERSHIP_CONFLICT:%' THEN RAISE; END IF;
  END;
  -- Same policy identity, different vehicle/customer: duplicate constraint must undo earlier inserts.
  BEGIN
    PERFORM public.onboard_motor_policy_commercial_status_v2(jsonb_set(p,'{policy,policyNumber}','"IFFCO-TEST-001"'));
    RAISE EXCEPTION 'TEST_UNEXPECTED_ACCEPT';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  IF (SELECT count(*) FROM public.policies)<>n OR (SELECT count(*) FROM public.customers)<>c OR (SELECT count(*) FROM public.vehicles)<>v THEN RAISE EXCEPTION 'negative transaction leaked rows'; END IF;
  RAISE NOTICE 'PASS unauthorized role/actor, ownership conflict, duplicate and rollback';
  -- Real UIIC source financial sample from Agent B PR 5461: TP 714, CGST 64, SGST 64, gross 842.
  -- No real identity, actual insurer master or source-byte attestation; diagnostic only.
  -- Execute in a subtransaction and force rollback; never count as booked.
  BEGIN
    r:=public.onboard_motor_policy_commercial_status_v2(p);
    SELECT jsonb_build_object('net',net_premium,'gst',gst_amount,'gross',gross_premium) INTO after_rows FROM public.policy_premium_details WHERE policy_id=(r->>'policyId')::uuid;
    RAISE NOTICE 'UIIC SOURCE FINANCIAL DIAGNOSTIC expected net=714 gst=128 gross=842, actual=%',after_rows;
    IF (after_rows->>'gst')::numeric<>128 OR (after_rows->>'gross')::numeric<>842 THEN
      RAISE NOTICE 'BLOCKER_UIIC_PRINTED_ROUNDING: canonical amount differs from source; requires Agent D review';
    END IF;
    RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='diagnostic rollback';
  EXCEPTION WHEN no_data_found THEN NULL;
  END;
  IF (SELECT count(*) FROM public.policies)<>n OR (SELECT count(*) FROM public.customers)<>c OR (SELECT count(*) FROM public.vehicles)<>v THEN RAISE EXCEPTION 'diagnostic rollback leaked rows'; END IF;
END $$;
