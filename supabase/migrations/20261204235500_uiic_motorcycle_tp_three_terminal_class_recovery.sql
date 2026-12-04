-- Exact-three one-use United India motorcycle TP canonical booking recovery.
-- Install ONLY after corrected TWP class converter (PR #5550) is live.
-- Original terminal audit, source replay audit, other insurer rules and conflict checks remain unchanged.
CREATE TABLE public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries (
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 operator_profile_id uuid NOT NULL,
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 extraction_fingerprint text NOT NULL CHECK(extraction_fingerprint ~ '^[a-f0-9]{64}$'),
 recovery_reason text NOT NULL DEFAULT 'uiic_motorcycle_tp_twp_class_parity_v1'
   CHECK(recovery_reason='uiic_motorcycle_tp_twp_class_parity_v1'),
 state text NOT NULL DEFAULT 'claimed'
   CHECK(state IN ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 policy_id uuid,
 failure_code text,
 CONSTRAINT uiic_motorcycle_tp_booking_recovery_terminal CHECK(
  (state='claimed' AND finished_at IS NULL AND policy_id IS NULL AND failure_code IS NULL)
  OR (state='booked' AND finished_at IS NOT NULL AND policy_id IS NOT NULL AND failure_code IS NULL)
  OR (state IN ('review_required','uncertain') AND finished_at IS NOT NULL AND policy_id IS NULL
    AND failure_code ~ '^[a-z0-9_]{1,80}$')
 )
);
ALTER TABLE public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries FROM public,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries TO service_role;

CREATE FUNCTION public.claim_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1(
 p_operator_profile_id uuid,p_limit integer DEFAULT 3
)
RETURNS TABLE(intake_id uuid,document_id uuid,extraction_fingerprint text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public','pg_catalog'
AS $claim$
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
 IF p_operator_profile_id IS NULL OR p_limit<1 OR p_limit>3 THEN
   RAISE EXCEPTION 'invalid_uiic_motorcycle_tp_recovery_parameters';
 END IF;
 RETURN QUERY WITH eligible AS MATERIALIZED (
  SELECT q.intake_id,q.document_id,q.extraction_fingerprint
  FROM public.policy_intake_requests i
  JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
  JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
   AND d.is_current=true AND d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path
  JOIN public.policy_intake_ai_auto_booking_attempts original ON original.intake_id=i.id
   AND original.document_id=q.document_id AND original.extraction_fingerprint=q.extraction_fingerprint
  JOIN public.policy_intake_ai_uiic_motorcycle_tp_canonical_replays source_replay
   ON source_replay.intake_id=i.id AND source_replay.document_id=q.document_id
  JOIN public.policy_intake_onboarding_drafts draft ON draft.intake_id=i.id
  WHERE (i.id,i.intake_number,q.document_id,q.extraction_fingerprint) IN (
   ('f9d7d07c-68a3-4919-b87f-b9d9a24907ee'::uuid,'PIR-261202-0801B5',
    '8618c8bd-2460-435f-b5a0-9431d5616c43'::uuid,'fa0eee56053402aeee927769dbdb737428a2e3ee9df57a65a880516002472332'),
   ('d5b59319-d5c7-4fd9-b129-610d50234af6'::uuid,'PIR-261202-BC71C0',
    'bb39850c-e8f4-42b9-a0ca-5d49f8ec802e'::uuid,'15bf2f1c99ecb33f1a659dd2fa0efb9be9521044534cc9999675b9c6b0a22989'),
   ('7e874e1e-37da-4cf1-9cb4-85bfd44e48e9'::uuid,'PIR-261202-EF9191',
    'bb044cb4-f102-4b8a-be92-14b3a62a5875'::uuid,'879fc46e99f55d2f6b086da1a257fcb8f0c31033dfa358bb60f798df361ea9da')
  )
  AND i.policy_type='motor' AND i.processing_lane='automation'
  AND i.status='in_review' AND i.ocr_status='completed'
  AND i.assigned_to_profile_id IS NULL AND i.final_policy_id IS NULL
  AND q.state='exception' AND q.exception_codes=ARRAY['booking_review_required']::text[]
  AND q.last_error_code='bulk_conversion_review_required'
  AND q.parser_id='united_india_motorcycle_tp_native_pdf' AND q.checks_passed=17
  AND q.lease_id IS NULL AND q.leased_until IS NULL
  AND original.operator_profile_id=p_operator_profile_id
  AND original.state='review_required' AND original.failure_code='commercial_identity_review'
  AND original.finished_at IS NOT NULL AND original.policy_id IS NULL
  AND draft.revision=1 AND draft.draft_payload->>'vehicleClass'='TWP'
  AND draft.draft_payload->>'policyProduct'='Third Party'
  AND NOT EXISTS(SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=i.id)
  AND NOT EXISTS(SELECT 1 FROM public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries x WHERE x.intake_id=i.id)
  ORDER BY i.created_at,i.id LIMIT p_limit FOR UPDATE OF q SKIP LOCKED
 ), inserted AS (
  INSERT INTO public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries AS recovery
   (intake_id,operator_profile_id,document_id,extraction_fingerprint)
  SELECT e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint FROM eligible e
  ON CONFLICT DO NOTHING
  RETURNING recovery.intake_id,recovery.document_id,recovery.extraction_fingerprint
 )
 SELECT x.intake_id,x.document_id,x.extraction_fingerprint FROM inserted x;
END;
$claim$;
REVOKE ALL ON FUNCTION public.claim_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1(uuid,integer)
 FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1(uuid,integer)
 TO service_role;

CREATE FUNCTION public.finish_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1(
 p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
 p_policy_id uuid DEFAULT NULL,p_failure_code text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public','pg_catalog'
AS $finish$
DECLARE changed integer;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
 IF p_state NOT IN ('booked','review_required','uncertain') THEN
  RAISE EXCEPTION 'invalid_uiic_motorcycle_tp_recovery_result';
 END IF;
 IF p_state='booked' AND (p_policy_id IS NULL OR p_failure_code IS NOT NULL
  OR NOT EXISTS(
    SELECT 1 FROM public.policy_intake_requests i
    JOIN public.policies p ON p.id=i.final_policy_id
    JOIN public.policy_documents pd ON pd.policy_id=p.id AND pd.source_intake_id=i.id
    WHERE i.id=p_intake_id AND i.status='completed' AND i.final_policy_id=p_policy_id
  )) THEN RAISE EXCEPTION 'uiic_motorcycle_tp_recovery_not_canonically_booked'; END IF;
 IF p_state<>'booked' AND (p_policy_id IS NOT NULL OR p_failure_code IS NULL
  OR p_failure_code !~ '^[a-z0-9_]{1,80}$') THEN
  RAISE EXCEPTION 'invalid_uiic_motorcycle_tp_recovery_review_result';
 END IF;
 UPDATE public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries r
 SET state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
 WHERE r.intake_id=p_intake_id AND r.document_id=p_document_id
  AND r.extraction_fingerprint=p_fingerprint AND r.state='claimed';
 GET DIAGNOSTICS changed=ROW_COUNT;
 RETURN changed=1;
END;
$finish$;
REVOKE ALL ON FUNCTION public.finish_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1(uuid,uuid,text,text,uuid,text)
 FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1(uuid,uuid,text,text,uuid,text)
 TO service_role;

-- Add one terminal-review recovery authorization to the canonical finalizer.
-- This is additive: it does not remove the existing reviewer, standard auto-booking,
-- or prior incident recovery clauses. Fail closed if anything changed.
DO $rewrite$
DECLARE
 original_body text;
 anchor text:='   )) then' || chr(10)
   || '    raise exception ''Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.'';';
 replacement text:=$auth$
   ) and not exists (
    SELECT 1 FROM public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries repair
    JOIN public.policy_intake_ai_auto_booking_attempts original ON original.intake_id=repair.intake_id
    JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=repair.intake_id
    JOIN public.policy_intake_documents d ON d.id=repair.document_id
    JOIN public.policy_intake_ai_uiic_motorcycle_tp_canonical_replays replay
      ON replay.intake_id=repair.intake_id AND replay.document_id=repair.document_id
    WHERE repair.intake_id=p_intake_id AND repair.intake_id IN (
      'f9d7d07c-68a3-4919-b87f-b9d9a24907ee'::uuid,
      'd5b59319-d5c7-4fd9-b129-610d50234af6'::uuid,
      '7e874e1e-37da-4cf1-9cb4-85bfd44e48e9'::uuid
    )
      AND v_intake.policy_type='motor' AND v_intake.processing_lane='automation'
      AND v_intake.status='in_review' AND v_intake.final_policy_id IS NULL
      AND v_intake.assigned_to_profile_id IS NULL
      AND repair.operator_profile_id=v_actor AND repair.state='claimed'
      AND repair.recovery_reason='uiic_motorcycle_tp_twp_class_parity_v1'
      AND original.operator_profile_id=v_actor AND original.state='review_required'
      AND original.failure_code='commercial_identity_review'
      AND original.finished_at IS NOT NULL AND original.policy_id IS NULL
      AND original.document_id=repair.document_id
      AND original.extraction_fingerprint=repair.extraction_fingerprint
      AND q.state IN ('exception','verified')
      AND q.exception_codes IN (ARRAY['booking_review_required']::text[],'{}'::text[])
      AND q.parser_id='united_india_motorcycle_tp_native_pdf' AND q.checks_passed=17
      AND q.document_id=repair.document_id AND q.extraction_fingerprint=repair.extraction_fingerprint
      AND d.intake_id=p_intake_id AND d.is_current=true
      AND d.storage_bucket=v_intake.storage_bucket AND d.storage_path=v_intake.storage_path
      AND NOT EXISTS(SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=p_intake_id)
   )) then
    raise exception 'Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.';$auth$;
BEGIN
 SELECT pg_get_functiondef(p.oid) INTO original_body
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname='finalize_policy_intake_motor_v1'
 AND pg_get_function_identity_arguments(p.oid)=
    'p_intake_id uuid, p_payload jsonb, p_expected_revision integer';
 IF original_body IS NULL OR md5(original_body)<>'60effef78413ef049b7dbfb120418b7c'
 THEN RAISE EXCEPTION 'uiic_motorcycle_tp_finalizer_drift'; END IF;
 IF (length(original_body)-length(replace(original_body,anchor,'')))<>length(anchor)
 THEN RAISE EXCEPTION 'uiic_motorcycle_tp_finalizer_anchor_mismatch'; END IF;
 EXECUTE replace(original_body,anchor,replacement);
END;
$rewrite$;
