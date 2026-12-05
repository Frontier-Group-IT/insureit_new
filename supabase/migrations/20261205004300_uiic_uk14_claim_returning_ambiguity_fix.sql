-- Repair only ambiguous INSERT RETURNING names in the exact UK14 recovery claim.
-- Preserve every eligibility predicate, immutable original attempt, and duplicate guard.
DO $fix$
DECLARE original text; revised text;
BEGIN
 SELECT pg_get_functiondef(p.oid) INTO original
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname='claim_ai_auto_booking_uiic_uk14_lpk_v1'
   AND pg_get_function_identity_arguments(p.oid)='p_operator_profile_id uuid, p_limit integer';
 IF original IS NULL OR md5(original)<>'9a67175bc178ee64d8e8bb6401c31939'
 THEN RAISE EXCEPTION 'uk14_claim_function_drift'; END IF;
 IF (length(original)-length(replace(original,'RETURNING intake_id,document_id,extraction_fingerprint','')))
     <> length('RETURNING intake_id,document_id,extraction_fingerprint')
 THEN RAISE EXCEPTION 'uk14_claim_returning_anchor_missing'; END IF;
 revised:=replace(original,
   'INSERT INTO public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts'||chr(10),
   'INSERT INTO public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts AS recovery'||chr(10));
 IF revised=original THEN RAISE EXCEPTION 'uk14_claim_target_anchor_missing'; END IF;
 revised:=replace(revised,
   'RETURNING intake_id,document_id,extraction_fingerprint',
   'RETURNING recovery.intake_id,recovery.document_id,recovery.extraction_fingerprint');
 EXECUTE revised;
END;
$fix$;
