-- Source-locked ONE-USE UK14 UIIC Tata LPK GCV recovery. Not executable
-- until the matching website worker/admission code is deployed, and not
-- eligible until the fresh local n8n source-model replay has verified 18/18.
-- Original booking attempt review_required/source_pdf_review is IMMUTABLE.
-- No general retry/reset/override authorization; the canonical Convert
-- action independently rereads the original current PDF and checks identity,
-- premium, customer, duplicate, coverage and vehicle-policy conflicts.
CREATE TABLE public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts (
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 operator_profile_id uuid NOT NULL,
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 extraction_fingerprint text NOT NULL CHECK(extraction_fingerprint ~ '^[a-f0-9]{64}$'),
 original_fingerprint text NOT NULL CHECK(original_fingerprint ~ '^[a-f0-9]{64}$'),
 reason text NOT NULL DEFAULT 'uiic_uk14_lpk_original_pdf_source_admission_v1'
  CHECK(reason='uiic_uk14_lpk_original_pdf_source_admission_v1'),
 state text NOT NULL DEFAULT 'claimed'
  CHECK(state IN ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 policy_id uuid,
 failure_code text,
 CONSTRAINT uk14_lpk_terminal CHECK (
   (state='claimed' AND finished_at IS NULL AND policy_id IS NULL AND failure_code IS NULL)
   OR (state='booked' AND finished_at IS NOT NULL AND policy_id IS NOT NULL AND failure_code IS NULL)
   OR (state IN ('review_required','uncertain') AND finished_at IS NOT NULL
      AND policy_id IS NULL AND failure_code ~ '^[a-z0-9_]{1,80}$')
 )
);
ALTER TABLE public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts TO service_role;

CREATE FUNCTION public.claim_ai_auto_booking_uiic_uk14_lpk_v1(
 p_operator_profile_id uuid,p_limit integer DEFAULT 1
) RETURNS TABLE(intake_id uuid,document_id uuid,extraction_fingerprint text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public','pg_catalog'
AS $claim$
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
 IF p_operator_profile_id IS NULL OR p_limit<>1
 THEN RAISE EXCEPTION 'uk14_lpk_invalid_claim_parameters'; END IF;
 RETURN QUERY WITH eligible AS MATERIALIZED (
  SELECT q.intake_id,q.document_id,q.extraction_fingerprint,a.extraction_fingerprint AS old_fp
  FROM public.policy_intake_requests i
  JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
  JOIN public.policy_intake_documents d ON d.id=q.document_id
    AND d.intake_id=i.id AND d.is_current=true
    AND d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path
  JOIN public.policy_intake_ai_auto_booking_attempts a ON a.intake_id=i.id
    AND a.document_id=q.document_id
  JOIN public.policy_intake_ai_uiic_lpk909_source_replay_audit source
    ON source.intake_id=i.id AND source.document_id=q.document_id
  JOIN public.policy_intake_ai_uiic_lpk909_model_reparse_audit model
    ON model.intake_id=i.id AND model.document_id=q.document_id
    AND model.previous_fingerprint=a.extraction_fingerprint
  WHERE i.id='43c8ded8-6f79-4f4d-a496-b1b0d908987b'::uuid
    AND i.intake_number='PIR-261204-37BCA2'
    AND q.document_id='23fc727d-cc0f-4ce1-8e10-2aa346fda0f2'::uuid
    AND i.processing_lane='automation' AND i.policy_type='motor'
    AND i.status='processing' AND i.ocr_status='pending'
    AND i.final_policy_id IS NULL AND i.matched_customer_id IS NULL
    AND i.assigned_to_profile_id IS NULL
    AND q.state='verified' AND q.exception_codes=ARRAY[]::text[]
    AND q.last_error_code IS NULL AND q.lease_id IS NULL AND q.leased_until IS NULL
    AND q.parser_id='united_india_gcv_native_pdf' AND q.checks_passed=18
    AND q.extraction_fingerprint ~ '^[a-f0-9]{64}$'
    AND q.extraction_fingerprint<>model.previous_fingerprint
    AND q.parser_revision='bridge-v1-insured-product-4e6f99a5d074'
    AND a.operator_profile_id=p_operator_profile_id
    AND a.state='review_required' AND a.failure_code='source_pdf_review'
    AND a.finished_at IS NOT NULL AND a.policy_id IS NULL
    AND source.action='parser_retry'
    AND source.normalized_policy_number='2230003126P113797727'
    AND model.published_n8n_version='9deaa8b7-2644-4b6a-899c-eb826b093e3e'
    AND NOT EXISTS (SELECT 1 FROM public.policy_intake_onboarding_drafts draft WHERE draft.intake_id=i.id)
    AND NOT EXISTS (SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=i.id)
    AND NOT EXISTS (SELECT 1 FROM public.policies p WHERE p.policy_no_normalized='2230003126P113797727')
    AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts prior WHERE prior.intake_id=i.id)
    AND EXISTS (
      SELECT 1 FROM public.policy_intake_ai_duplicate_match_evidence e
      JOIN public.policy_intake_requests later ON later.id=e.intake_id
      JOIN public.policy_intake_ai_processing_queue sibling ON sibling.intake_id=later.id
      WHERE e.match_kind='earlier_intake'
        AND e.normalized_policy_number='2230003126P113797727'
        AND e.matched_intake_id=i.id AND later.intake_number='PIR-261204-8E819D'
        AND sibling.state='duplicate' AND sibling.exception_codes @> ARRAY['duplicate_policy']::text[]
    )
  FOR UPDATE OF q SKIP LOCKED
 ), ins AS (
  INSERT INTO public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts
    (intake_id,operator_profile_id,document_id,extraction_fingerprint,original_fingerprint)
  SELECT e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint,e.old_fp
    FROM eligible e ON CONFLICT DO NOTHING
  RETURNING intake_id,document_id,extraction_fingerprint
 )
 SELECT x.intake_id,x.document_id,x.extraction_fingerprint FROM ins x;
END;
$claim$;
REVOKE ALL ON FUNCTION public.claim_ai_auto_booking_uiic_uk14_lpk_v1(uuid,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_auto_booking_uiic_uk14_lpk_v1(uuid,integer) TO service_role;

CREATE FUNCTION public.finish_ai_auto_booking_uiic_uk14_lpk_v1(
 p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
 p_policy_id uuid DEFAULT NULL,p_failure_code text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public','pg_catalog'
AS $finish$
DECLARE changed integer;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
 IF p_state NOT IN ('booked','review_required','uncertain') THEN
  RAISE EXCEPTION 'uk14_lpk_invalid_completion_state'; END IF;
 IF p_state='booked' AND (p_policy_id IS NULL OR p_failure_code IS NOT NULL
   OR NOT EXISTS(
     SELECT 1 FROM public.policy_intake_requests i
     JOIN public.policies p ON p.id=i.final_policy_id
     JOIN public.policy_documents pd ON pd.source_intake_id=i.id AND pd.policy_id=p.id
     WHERE i.id=p_intake_id AND i.status='completed' AND i.final_policy_id=p_policy_id))
 THEN RAISE EXCEPTION 'uk14_lpk_policy_register_unverified'; END IF;
 IF p_state<>'booked' AND (p_policy_id IS NOT NULL OR p_failure_code IS NULL
   OR p_failure_code !~ '^[a-z0-9_]{1,80}$')
 THEN RAISE EXCEPTION 'uk14_lpk_invalid_terminal_review'; END IF;
 UPDATE public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts a
   SET state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
 WHERE a.intake_id=p_intake_id AND a.document_id=p_document_id
   AND a.extraction_fingerprint=p_fingerprint AND a.state='claimed';
 GET DIAGNOSTICS changed=ROW_COUNT;
 RETURN changed=1;
END;
$finish$;
REVOKE ALL ON FUNCTION public.finish_ai_auto_booking_uiic_uk14_lpk_v1(uuid,uuid,text,text,uuid,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_ai_auto_booking_uiic_uk14_lpk_v1(uuid,uuid,text,text,uuid,text)
 TO service_role;

-- Additive finalizer authorization for a SINGLE active exact-source claim.
-- Never change the prior automation authorization arms, business rules,
-- canonical booking transaction, customer matching or policy duplication.
DO $auth_patch$
DECLARE
 old_def text;
 anchor text := '   )) then'||chr(10)||
 '    raise exception ''Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.'';';
 replacement text := $new$
   ) AND NOT EXISTS (
      SELECT 1 FROM public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts uk14
      JOIN public.policy_intake_ai_auto_booking_attempts original
        ON original.intake_id=uk14.intake_id
      JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=uk14.intake_id
      JOIN public.policy_intake_documents d ON d.id=uk14.document_id
      JOIN public.policy_intake_ai_uiic_lpk909_model_reparse_audit model
        ON model.intake_id=uk14.intake_id AND model.document_id=uk14.document_id
      WHERE uk14.intake_id=p_intake_id
        AND uk14.intake_id='43c8ded8-6f79-4f4d-a496-b1b0d908987b'::uuid
        AND v_intake.intake_number='PIR-261204-37BCA2'
        AND v_intake.policy_type='motor' AND v_intake.processing_lane='automation'
        AND v_intake.status IN ('processing','in_review')
        AND v_intake.assigned_to_profile_id IS NULL
        AND v_intake.final_policy_id IS NULL
        AND uk14.operator_profile_id=v_actor AND uk14.state='claimed'
        AND uk14.reason='uiic_uk14_lpk_original_pdf_source_admission_v1'
        AND uk14.original_fingerprint=model.previous_fingerprint
        AND original.operator_profile_id=v_actor
        AND original.state='review_required'
        AND original.failure_code='source_pdf_review'
        AND original.finished_at IS NOT NULL AND original.policy_id IS NULL
        AND original.document_id=uk14.document_id
        AND original.extraction_fingerprint=uk14.original_fingerprint
        AND q.state='verified' AND cardinality(q.exception_codes)=0
        AND q.parser_id='united_india_gcv_native_pdf' AND q.checks_passed=18
        AND q.document_id=uk14.document_id
        AND q.extraction_fingerprint=uk14.extraction_fingerprint
        AND uk14.extraction_fingerprint<>uk14.original_fingerprint
        AND d.intake_id=p_intake_id AND d.is_current=true
        AND d.storage_bucket=v_intake.storage_bucket
        AND d.storage_path=v_intake.storage_path
        AND NOT EXISTS (
          SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=p_intake_id
        )
   )) then
    raise exception 'Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.';$new$;
BEGIN
 SELECT pg_get_functiondef(p.oid) INTO old_def FROM pg_proc p
 JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname='finalize_policy_intake_motor_v1'
  AND pg_get_function_identity_arguments(p.oid)=
    'p_intake_id uuid, p_payload jsonb, p_expected_revision integer';
 IF old_def IS NULL OR md5(old_def)<>'7db9e2bb905d643a4c6508a55a703254'
 THEN RAISE EXCEPTION 'uiic_uk14_lpk_finalizer_drift'; END IF;
 IF (length(old_def)-length(replace(old_def,anchor,'')))<>length(anchor)
 THEN RAISE EXCEPTION 'uiic_uk14_lpk_finalizer_anchor_missing'; END IF;
 EXECUTE replace(old_def,anchor,replacement);
END;
$auth_patch$;
