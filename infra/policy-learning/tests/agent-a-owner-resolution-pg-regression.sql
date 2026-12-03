\set ON_ERROR_STOP on
-- Not a booking, ownership transfer, or production migration.
CREATE FUNCTION public.agent_a_expect_owner_rejection(p_id uuid,p_doc uuid,p_fp text,p_vehicle uuid,p_owner uuid,p_actor uuid,p_action text)
 RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
 BEGIN
  PERFORM public.agent_a_review_existing_vehicle_owner_v1(
   p_id,p_actor,p_doc,p_fp,p_vehicle,p_owner,p_action,'CASE-REVIEW-SYNTH-20261203');
  RAISE EXCEPTION 'unsafe_owner_review_accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='unsafe_owner_review_accepted' THEN RAISE;END IF;END;
 RETURN true;
END $$;
SET ROLE service_role;
DO $$DECLARE v jsonb;BEGIN
 v:=public.agent_a_owner_resolution_dossier_v1(
 '11111111-1111-4111-8111-111111111111',
 '44444444-4444-4444-8444-444444444444');
 IF v->>'intakeNumber'<>'PIR-261202-8E1C54'
 OR v->>'sourceAndMasterOwnerMatch'<>'false'
 OR v->>'registeredOwnerCustomerId' IS NULL
 THEN RAISE EXCEPTION 'source-vs-master evidence dossier incorrect';END IF;
END$$;
-- Three genuine source/master ownership mismatches are held, NEVER automatically reassigned.
DO $$DECLARE result jsonb;BEGIN
 result:=public.agent_a_review_existing_vehicle_owner_v1(
 '11111111-1111-4111-8111-111111111111','44444444-4444-4444-8444-444444444444',
 'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64),
 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
 'hold_conflict','CASE-REVIEW-SYNTH-20261203');
 IF result->>'state'<>'human_ownership_proof_required' THEN RAISE EXCEPTION 'hold not audited';END IF;
END $$;
SELECT public.agent_a_expect_owner_rejection('11111111-1111-4111-8111-111111111111',
'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64),
'cccccccc-cccc-4ccc-8ccc-ccccccccccc1','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
'44444444-4444-4444-8444-444444444444','verify_existing_owner');
SELECT public.agent_a_expect_owner_rejection('11111111-1111-4111-8111-111111111111',
'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64),
'cccccccc-cccc-4ccc-8ccc-ccccccccccc1','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
'44444444-4444-4444-8444-444444444444','verify_existing_owner');
SELECT public.agent_a_expect_owner_rejection('11111111-1111-4111-8111-111111111111',
'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64),
'cccccccc-cccc-4ccc-8ccc-ccccccccccc1','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
'55555555-5555-4555-8555-555555555555','hold_conflict');
SELECT public.agent_a_expect_owner_rejection('22222222-2222-4222-8222-222222222222',
'dddddddd-dddd-4ddd-8ddd-dddddddddd02',repeat('f',64),
'cccccccc-cccc-4ccc-8ccc-ccccccccccc2','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
'44444444-4444-4444-8444-444444444444','hold_conflict');
RESET ROLE;
-- Operator's previously authorized ownership master correction (in disposable
-- PostgreSQL ONLY) makes source/customer/vehicle identities genuinely agree.
BEGIN;
UPDATE public.vehicles SET customer_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
SET LOCAL ROLE service_role;
DO $$DECLARE ids uuid[]:=ARRAY[
 '11111111-1111-4111-8111-111111111111'::uuid,
 '22222222-2222-4222-8222-222222222222'::uuid,
 '33333333-3333-4333-8333-333333333333'::uuid];
 docs uuid[]:=ARRAY[
 'dddddddd-dddd-4ddd-8ddd-dddddddddd01'::uuid,
 'dddddddd-dddd-4ddd-8ddd-dddddddddd02'::uuid,
 'dddddddd-dddd-4ddd-8ddd-dddddddddd03'::uuid];
 vehicles uuid[]:=ARRAY[
 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'::uuid,
 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2'::uuid,
 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3'::uuid];
 n integer; result jsonb;again jsonb;
BEGIN
 FOR n IN 1..3 LOOP
  result:=public.agent_a_review_existing_vehicle_owner_v1(
    ids[n],'44444444-4444-4444-8444-444444444444',docs[n],
    repeat(chr(96+n),64),vehicles[n],
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    'verify_existing_owner','CASE-REVIEW-APPROVED-SYNTH-20261203');
  IF result->>'state'<>'verified_existing_owner' THEN RAISE EXCEPTION 'verified matched owner unresolved';END IF;
 END LOOP;
 again:=public.agent_a_review_existing_vehicle_owner_v1(
 ids[1],'44444444-4444-4444-8444-444444444444',docs[1],repeat('a',64),
 vehicles[1],'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
 'verify_existing_owner','CASE-REVIEW-APPROVED-SYNTH-20261203');
 IF again->>'alreadyVerified'<>'true' THEN RAISE EXCEPTION 'owner resolution not idempotent';END IF;
 IF (SELECT count(*) FROM public.policy_intake_ai_verified_owner_resolutions)<>3
 OR (SELECT count(*) FROM public.policy_intake_ai_owner_review_events)<>4
 OR (SELECT count(*) FROM public.policy_intake_ai_auto_booking_attempts
 WHERE state='review_required' AND failure_code='vehicle_ownership')<>3
 OR (SELECT count(*) FROM public.policy_intake_requests
 WHERE status='in_review' AND final_policy_id IS NULL)<>3 THEN
 RAISE EXCEPTION 'original terminal or intake modified by human review';END IF;
END $$;
ROLLBACK;
\echo 'PASS: three source-qualified ownership human hold/verify paths and immutable original booking claims'
