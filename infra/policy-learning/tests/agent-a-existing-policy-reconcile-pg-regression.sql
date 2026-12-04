\set ON_ERROR_STOP on
-- All negative cases run in transactions rolled back before successful reconciliation.
-- No production policy/accounting/customer/vehicle rows are touched.
CREATE OR REPLACE FUNCTION public.agent_a_test_denied(p_actor uuid,p_policy uuid,p_doc uuid,p_fp text,p_id uuid)
 RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
 BEGIN
  PERFORM public.reconcile_agent_a_existing_policy_v1(p_id,p_actor,p_policy,p_doc,p_fp);
  RAISE EXCEPTION 'denial_expected';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM='denial_expected' THEN RAISE; END IF;
 END;
 RETURN true;
END $$;
-- These contracts must fail before any intake finalization.
SET ROLE service_role;
SELECT public.agent_a_test_denied('55555555-5555-4555-8555-555555555555',
'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','30000000-0000-4000-8000-000000000001',repeat('a',64),'11111111-1111-4111-8111-111111111111');
SELECT public.agent_a_test_denied('44444444-4444-4444-8444-444444444444',
'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','30000000-0000-4000-8000-000000000001',repeat('f',64),'11111111-1111-4111-8111-111111111111');
SELECT public.agent_a_test_denied('44444444-4444-4444-8444-444444444444',
'ffffffff-ffff-4fff-8fff-ffffffffffff','30000000-0000-4000-8000-000000000001',repeat('a',64),'11111111-1111-4111-8111-111111111111');
RESET ROLE;

-- Each identity dimension must fail independently.
BEGIN;
UPDATE public.policy_intake_documents SET is_current=false WHERE id='30000000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
SELECT public.agent_a_test_denied('44444444-4444-4444-8444-444444444444','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','30000000-0000-4000-8000-000000000001',repeat('a',64),'11111111-1111-4111-8111-111111111111');
ROLLBACK;
BEGIN;
UPDATE public.policy_intake_requests SET ocr_fields=jsonb_set(ocr_fields,'{1,value}',to_jsonb('Wrong Insurer'::text),false)
 WHERE id='11111111-1111-4111-8111-111111111111';
SET LOCAL ROLE service_role;
SELECT public.agent_a_test_denied('44444444-4444-4444-8444-444444444444','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','30000000-0000-4000-8000-000000000001',repeat('a',64),'11111111-1111-4111-8111-111111111111');
ROLLBACK;
BEGIN;
UPDATE public.policy_intake_requests SET ocr_fields=jsonb_set(ocr_fields,'{3,value}',to_jsonb('WRONGCHASSIS'::text),false)
 WHERE id='11111111-1111-4111-8111-111111111111';
SET LOCAL ROLE service_role;
SELECT public.agent_a_test_denied('44444444-4444-4444-8444-444444444444','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','30000000-0000-4000-8000-000000000001',repeat('a',64),'11111111-1111-4111-8111-111111111111');
ROLLBACK;
BEGIN;
DELETE FROM public.policy_documents WHERE policy_id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
SET LOCAL ROLE service_role;
SELECT public.agent_a_test_denied('44444444-4444-4444-8444-444444444444','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','30000000-0000-4000-8000-000000000001',repeat('a',64),'11111111-1111-4111-8111-111111111111');
ROLLBACK;
BEGIN;
UPDATE public.policies SET status='canceled' WHERE id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
SET LOCAL ROLE service_role;
SELECT public.agent_a_test_denied('44444444-4444-4444-8444-444444444444','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','30000000-0000-4000-8000-000000000001',repeat('a',64),'11111111-1111-4111-8111-111111111111');
ROLLBACK;
BEGIN;
UPDATE public.policy_intake_requests SET assigned_to_profile_id='55555555-5555-4555-8555-555555555555'
 WHERE id='11111111-1111-4111-8111-111111111111';
SET LOCAL ROLE service_role;
SELECT public.agent_a_test_denied('44444444-4444-4444-8444-444444444444','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','30000000-0000-4000-8000-000000000001',repeat('a',64),'11111111-1111-4111-8111-111111111111');
ROLLBACK;

-- Successful idempotent canonical link of each existing policy, with no new premium/financial rows.
SET ROLE service_role;
DO $$ DECLARE a jsonb; b jsonb; again jsonb; BEGIN
 a:=public.reconcile_agent_a_existing_policy_v1('11111111-1111-4111-8111-111111111111',
 '44444444-4444-4444-8444-444444444444','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
 '30000000-0000-4000-8000-000000000001',repeat('a',64));
 b:=public.reconcile_agent_a_existing_policy_v1('22222222-2222-4222-8222-222222222222',
 '44444444-4444-4444-8444-444444444444','ffffffff-ffff-4fff-8fff-ffffffffffff',
 '30000000-0000-4000-8000-000000000002',repeat('b',64));
 again:=public.reconcile_agent_a_existing_policy_v1('11111111-1111-4111-8111-111111111111',
 '44444444-4444-4444-8444-444444444444','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
 '30000000-0000-4000-8000-000000000001',repeat('a',64));
 IF a->>'ok'<>'true' OR b->>'ok'<>'true' OR again->>'alreadyReconciled'<>'true' THEN RAISE EXCEPTION 'reconciliation_not_idempotent';END IF;
 IF (SELECT count(*) FROM public.policy_intake_requests WHERE status='completed' AND final_policy_id IS NOT NULL)<>2
 OR (SELECT count(*) FROM public.policy_intake_ai_existing_policy_reconciliations)<>2
 OR (SELECT count(*) FROM public.policies)<>2
 OR (SELECT sum(net_premium) FROM public.policy_premium_details)<>36000
 OR (SELECT sum(premium_amount) FROM public.policies)<>36000
 OR (SELECT count(*) FROM public.policy_documents)<>2
 OR (SELECT count(*) FROM public.vehicles)<>2
 OR (SELECT count(*) FROM public.customers)<>2 THEN RAISE EXCEPTION 'canonical_record_or_finance_changed'; END IF;
END $$;
SELECT public.agent_a_test_denied('44444444-4444-4444-8444-444444444444',
'ffffffff-ffff-4fff-8fff-ffffffffffff','30000000-0000-4000-8000-000000000001',repeat('a',64),'11111111-1111-4111-8111-111111111111');
RESET ROLE;
\echo 'PASS exact existing-policy two-case link, immutable finance and policy copy, replay denial, negative matrix'
