\set ON_ERROR_STOP on
-- Exact 8E1C54 only, disposable real PostgreSQL. No live booking or assignment.
CREATE FUNCTION public.agent_a_resume_expect_denied(
 p_operator uuid,p_doc uuid,p_fp text
) RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
 BEGIN
  PERFORM public.claim_agent_a_verified_owner_8e1c54_resume_v1(
   '11111111-1111-4111-8111-111111111111',p_operator,p_doc,p_fp);
  RAISE EXCEPTION 'unexpected_resume_claim_accepted';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM='unexpected_resume_claim_accepted' THEN RAISE;END IF;
 END;
 RETURN true;
END $$;
SET ROLE service_role;
-- Prior source/vehicle ownership conflict must not grant any booking claim.
SELECT public.agent_a_resume_expect_denied(
 '44444444-4444-4444-8444-444444444444',
 'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64));
RESET ROLE;

-- Simulates the human-authenticated existing master correction in this
-- disposable database. It never occurs on real production records here.
BEGIN;
UPDATE public.vehicles
 SET customer_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
 WHERE id='cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
SET LOCAL ROLE service_role;
DO $$DECLARE r jsonb;BEGIN
 r:=public.agent_a_review_existing_vehicle_owner_v1(
  '11111111-1111-4111-8111-111111111111',
  '44444444-4444-4444-8444-444444444444',
  'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64),
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'verify_existing_owner','CASE-REVIEW-SYNTH-AUTHORIZED-20261203');
 IF r->>'state'<>'verified_existing_owner' THEN RAISE EXCEPTION 'human_owner_proof_not_created';END IF;
END $$;
SELECT public.agent_a_resume_expect_denied(
 '55555555-5555-4555-8555-555555555555',
 'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64));
SELECT public.agent_a_resume_expect_denied(
 '44444444-4444-4444-8444-444444444444',
 'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('f',64));

-- Current PDF switch invalidates approval, even if the owner was previously verified.
SAVEPOINT source_drift;
UPDATE public.policy_intake_documents SET is_current=false
 WHERE id='dddddddd-dddd-4ddd-8ddd-dddddddddd01';
SELECT public.agent_a_resume_expect_denied(
 '44444444-4444-4444-8444-444444444444',
 'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64));
ROLLBACK TO SAVEPOINT source_drift;

-- A newly discovered canonical duplicate forbids new booking.
SAVEPOINT duplicate_policy;
INSERT INTO public.policies VALUES(
 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','SYNTH8E1C541');
SELECT public.agent_a_resume_expect_denied(
 '44444444-4444-4444-8444-444444444444',
 'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64));
ROLLBACK TO SAVEPOINT duplicate_policy;

DO $$DECLARE r boolean;BEGIN
 r:=public.claim_agent_a_verified_owner_8e1c54_resume_v1(
   '11111111-1111-4111-8111-111111111111',
   '44444444-4444-4444-8444-444444444444',
   'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64));
 IF r IS DISTINCT FROM true THEN RAISE EXCEPTION 'fresh_human_verified_resume_claim_missing';END IF;
 IF (SELECT assigned_to_profile_id FROM public.policy_intake_requests
 WHERE id='11111111-1111-4111-8111-111111111111')
 IS DISTINCT FROM '44444444-4444-4444-8444-444444444444'::uuid
 THEN RAISE EXCEPTION 'only_authorized_human_actor_must_be_assigned';END IF;
 IF (SELECT state FROM public.policy_intake_ai_auto_booking_attempts
 WHERE intake_id='11111111-1111-4111-8111-111111111111')<>'review_required'
 THEN RAISE EXCEPTION 'original_terminal_attempt_was_reset';END IF;
END $$;
-- Any concurrent duplicate or re-entry cannot acquire another one-time claim.
SELECT public.agent_a_resume_expect_denied(
 '44444444-4444-4444-8444-444444444444',
 'dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64));
DO $$BEGIN
 BEGIN
  PERFORM public.finish_agent_a_verified_owner_8e1c54_resume_v1(
  '11111111-1111-4111-8111-111111111111',
  '44444444-4444-4444-8444-444444444444','booked',null);
  RAISE EXCEPTION 'booked_without_canonical_policy_accepted';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM='booked_without_canonical_policy_accepted' THEN RAISE;END IF;
 END;
END$$;
-- Synthetic canonical completion only validates terminal ledger contract.
-- It does NOT prove the actual Motor commercial engine booking.
INSERT INTO public.policies VALUES(
 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','SYNTH8E1C541');
UPDATE public.policy_intake_requests
 SET status='completed',final_policy_id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
 WHERE id='11111111-1111-4111-8111-111111111111';
DO $$BEGIN
 IF public.finish_agent_a_verified_owner_8e1c54_resume_v1(
 '11111111-1111-4111-8111-111111111111',
 '44444444-4444-4444-8444-444444444444','booked',null) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'new_claim_terminal_booked_missing';END IF;
 IF public.finish_agent_a_verified_owner_8e1c54_resume_v1(
 '11111111-1111-4111-8111-111111111111',
 '44444444-4444-4444-8444-444444444444','booked',null) IS DISTINCT FROM false
 THEN RAISE EXCEPTION 'new_claim_terminal_not_exact_once';END IF;
 IF (SELECT policy_id FROM public.policy_intake_ai_owner_verified_resume_claims
 WHERE intake_id='11111111-1111-4111-8111-111111111111')
 IS DISTINCT FROM 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid
 THEN RAISE EXCEPTION 'new_claim_did_not_link_canonical_policy';END IF;
 IF (SELECT state FROM public.policy_intake_ai_auto_booking_attempts
 WHERE intake_id='11111111-1111-4111-8111-111111111111')<>'review_required'
 THEN RAISE EXCEPTION 'original_terminal_claim_mutated';END IF;
END $$;
ROLLBACK;
\echo 'PASS 8E1C54 human-proof to one-time resume authorization, source drift/duplicate/actor negatives, original terminal unchanged'
