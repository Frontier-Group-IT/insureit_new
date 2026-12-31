-- INSUREIT read-only post-migration regression checks.
-- Run against Insureit_Web using a privileged maintenance connection.
-- No booking or endorsement is attempted.
DO $test$
DECLARE
  bad_count bigint;
BEGIN
  IF NOT public.endorsement_ai_intake_safe_for_manual_v1('0df185c2-2d76-4886-8c68-0944e9a89b13') THEN
    RAISE EXCEPTION 'Affected reviewed intake must qualify after verified transfer';
  END IF;
  SELECT count(*) INTO bad_count
  FROM public.policy_intake_ai_auto_booking_attempts a
  JOIN public.policy_intake_requests i ON i.id=a.intake_id
  WHERE a.state IN ('claimed','booked','uncertain')
    AND public.endorsement_ai_intake_safe_for_manual_v1(i.id);
  IF bad_count<>0 THEN RAISE EXCEPTION 'Active, booked, or uncertain AI attempts were admitted'; END IF;
  SELECT count(*) INTO bad_count
  FROM public.policy_intake_ai_auto_booking_attempts a
  JOIN public.policy_intake_requests i ON i.id=a.intake_id
  WHERE a.state='review_required' AND i.processing_lane='automation'
    AND public.endorsement_ai_intake_safe_for_manual_v1(i.id);
  IF bad_count<>0 THEN RAISE EXCEPTION 'Untransferred automation reviews were admitted'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.policy_endorsements
    WHERE intake_id='0df185c2-2d76-4886-8c68-0944e9a89b13'
  ) THEN RAISE EXCEPTION 'Test must not register an endorsement'; END IF;
  RAISE NOTICE 'PASS: reviewed transfer allowed; booked/claimed/uncertain/untransferred denied; no endorsement written';
END
$test$;
