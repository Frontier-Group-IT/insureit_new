-- EXACT one-use canonical booking recovery for source-certified Punjab Tata Signa.
-- Current source drift: original old manufacturer gate left an untouched
-- revision-1 onboarding draft with CPA=0/No; signed source prints CPA 325.
-- This guarded claim permits rereading the original PDF and CAS rebuilding
-- that untouched machine-generated draft; no operator-edited draft qualifies.
-- ONLY after code with the corrected manufacturer gate is deployed.
-- The 18/18 current PDF, immutable first booking review, one-use extraction
-- replay and policy duplicate guards must all match. No blanket retry.
CREATE TABLE public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts (
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 operator_profile_id uuid NOT NULL,
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 extraction_fingerprint text NOT NULL CHECK(extraction_fingerprint ~ '^[a-f0-9]{64}$'),
 reason text NOT NULL DEFAULT 'uiic_pb_tata_verified_split_gst_canonical_v1'
   CHECK(reason='uiic_pb_tata_verified_split_gst_canonical_v1'),
 state text NOT NULL DEFAULT 'claimed'
   CHECK(state IN ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 policy_id uuid,
 failure_code text,
 CONSTRAINT uiic_pb_tata_recovery_terminal CHECK (
   (state='claimed' AND finished_at IS NULL AND policy_id IS NULL AND failure_code IS NULL)
   OR (state='booked' AND finished_at IS NOT NULL AND policy_id IS NOT NULL AND failure_code IS NULL)
   OR (state IN ('review_required','uncertain') AND finished_at IS NOT NULL
       AND policy_id IS NULL AND failure_code ~ '^[a-z0-9_]{1,80}$')
 )
);
ALTER TABLE public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts TO service_role;

CREATE FUNCTION public.claim_ai_auto_booking_uiic_pb_tata_v1(
 p_operator_profile_id uuid,p_limit integer DEFAULT 1
) RETURNS TABLE(intake_id uuid,document_id uuid,extraction_fingerprint text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public','pg_catalog'
AS $claim$
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
 IF p_operator_profile_id IS NULL OR p_limit<>1
 THEN RAISE EXCEPTION 'uiic_pb_tata_invalid_claim_parameters'; END IF;
 RETURN QUERY WITH eligible AS MATERIALIZED (
  SELECT q.intake_id,q.document_id,q.extraction_fingerprint
  FROM public.policy_intake_requests i
  JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
  JOIN public.policy_intake_documents d ON d.id=q.document_id
    AND d.intake_id=i.id AND d.is_current=true
    AND d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path
  JOIN public.policy_intake_ai_auto_booking_attempts original ON original.intake_id=i.id
    AND original.document_id=q.document_id
    AND original.extraction_fingerprint=q.extraction_fingerprint
  JOIN public.policy_intake_ai_uiic_pb_tata_signa_replay_audit source
    ON source.intake_id=i.id AND source.document_id=q.document_id
  WHERE i.id='73eaf092-888f-4004-b964-5a3dacbc036d'::uuid
    AND i.intake_number='PIR-261205-0D9A8D'
    AND q.document_id='ec7217ee-6e2a-4581-a792-8f969ee17509'::uuid
    AND i.processing_lane='automation' AND i.policy_type='motor'
    AND i.status='in_review' AND i.ocr_status='completed'
    AND i.final_policy_id IS NULL AND i.matched_customer_id IS NULL
    AND i.assigned_to_profile_id IS NULL
    AND q.state='exception'
    AND q.exception_codes=ARRAY['booking_review_required']::text[]
    AND q.last_error_code='uiic_insurer_product_vehicle_conflict'
    AND q.lease_id IS NULL AND q.leased_until IS NULL
    AND q.parser_id='united_india_gcv_punjab_split_gst_native_pdf'
    AND q.checks_passed=18
    AND q.extraction_fingerprint='f73ad041f7c5ff1c66b6763e55bcc4f068389156a7c61dd6df90bc3bd4f291a4'
    AND q.parser_revision='bridge-v1-insured-product-4e6f99a5d074'
    AND original.operator_profile_id=p_operator_profile_id
    AND original.state='review_required'
    AND original.failure_code='source_pdf_review'
    AND original.finished_at IS NOT NULL AND original.policy_id IS NULL
    AND source.original_state='exception'
    AND source.source_policy_number='2009003126P113722520'
    AND source.published_n8n_version='96346353-4f1e-4c20-aa69-9dc116dbf976'
    AND source.required_web_commit='9408f54079cce840504c733d708430b9be2f4bc2'
    -- This draft was generated once by the OLD manufacturer gate (before
    -- PR #5575 was deployed). It has never been manually edited. The worker
    -- will reread the CURRENT source PDF and CAS-replace the whole draft with
    -- the independently verified positive CPA and CPA opt-in. Any operator
    -- edits, changed premiums, different car, stale PDF or another attempt
    -- must be blocked rather than overridden.
    AND EXISTS (
      SELECT 1 FROM public.policy_intake_onboarding_drafts dft
      WHERE dft.intake_id=i.id AND dft.revision=1
        AND dft.created_at=dft.updated_at
        AND dft.updated_by_profile_id=original.operator_profile_id
        AND dft.created_at>original.finished_at
        AND dft.draft_payload->>'policyNo'='2009003126P113722520'
        AND dft.draft_payload->>'registrationNo'='PB02FG7723'
        AND dft.draft_payload->>'make'='Tata'
        AND dft.draft_payload->>'model'='SIGNA 2832.TK BSVI HD 16BOX'
        AND dft.draft_payload->>'policyProduct'='Package'
        AND dft.draft_payload->>'vehicleClass'='GCV'
        AND dft.draft_payload->>'od'='18695'
        AND dft.draft_payload->>'tp'='44375'
        AND dft.draft_payload->>'cpa'='0'
        AND dft.draft_payload->>'cpaOpted'='No'
    )
    AND NOT EXISTS(SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=i.id)
    AND NOT EXISTS(SELECT 1 FROM public.policies p WHERE p.policy_no_normalized='2009003126P113722520')
    AND NOT EXISTS(SELECT 1 FROM public.policy_intake_ai_duplicate_match_evidence e
      WHERE e.normalized_policy_number='2009003126P113722520')
    AND NOT EXISTS(SELECT 1 FROM public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts x
      WHERE x.intake_id=i.id)
  FOR UPDATE OF q SKIP LOCKED
 ), ins AS (
  INSERT INTO public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts AS recovery
    (intake_id,operator_profile_id,document_id,extraction_fingerprint)
  SELECT e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
  FROM eligible e ON CONFLICT DO NOTHING
  RETURNING recovery.intake_id,recovery.document_id,recovery.extraction_fingerprint
 )
 SELECT x.intake_id,x.document_id,x.extraction_fingerprint FROM ins x;
END;
$claim$;
REVOKE ALL ON FUNCTION public.claim_ai_auto_booking_uiic_pb_tata_v1(uuid,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_auto_booking_uiic_pb_tata_v1(uuid,integer) TO service_role;

CREATE FUNCTION public.finish_ai_auto_booking_uiic_pb_tata_v1(
 p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
 p_policy_id uuid DEFAULT NULL,p_failure_code text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public','pg_catalog'
AS $finish$
DECLARE changed integer;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
 IF p_state NOT IN ('booked','review_required','uncertain')
 THEN RAISE EXCEPTION 'uiic_pb_tata_invalid_completion_state'; END IF;
 IF p_state='booked' AND (p_policy_id IS NULL OR p_failure_code IS NOT NULL
   OR NOT EXISTS(
    SELECT 1 FROM public.policy_intake_requests i
    JOIN public.policies p ON p.id=i.final_policy_id
    JOIN public.policy_documents pd ON pd.source_intake_id=i.id AND pd.policy_id=p.id
    WHERE i.id=p_intake_id AND i.status='completed' AND i.final_policy_id=p_policy_id
      AND p.policy_no_normalized='2009003126P113722520'))
 THEN RAISE EXCEPTION 'uiic_pb_tata_policy_register_unverified'; END IF;
 IF p_state<>'booked' AND (p_policy_id IS NOT NULL OR p_failure_code IS NULL
   OR p_failure_code !~ '^[a-z0-9_]{1,80}$')
 THEN RAISE EXCEPTION 'uiic_pb_tata_invalid_terminal_review'; END IF;
 UPDATE public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts r
   SET state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
 WHERE r.intake_id=p_intake_id AND r.document_id=p_document_id
   AND r.extraction_fingerprint=p_fingerprint AND r.state='claimed';
 GET DIAGNOSTICS changed=ROW_COUNT;
 RETURN changed=1;
END;
$finish$;
REVOKE ALL ON FUNCTION public.finish_ai_auto_booking_uiic_pb_tata_v1(uuid,uuid,text,text,uuid,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_ai_auto_booking_uiic_pb_tata_v1(uuid,uuid,text,text,uuid,text)
 TO service_role;

-- Additive exact-case authorization for a separate active claim. Preserve
-- every existing original-claim, other-insurer, duplication and business gate.
-- The live finalizer definition is pinned to stop on any independent migration.
DO $auth_patch$
DECLARE
 old_def text;
 anchor text := '   )) then'||chr(10)||
 '    raise exception ''Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.'';';
 replacement text := $new$
   ) AND NOT EXISTS (
      SELECT 1 FROM public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts pb
      JOIN public.policy_intake_ai_auto_booking_attempts original
        ON original.intake_id=pb.intake_id
      JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=pb.intake_id
      JOIN public.policy_intake_documents d ON d.id=pb.document_id
      JOIN public.policy_intake_ai_uiic_pb_tata_signa_replay_audit source
        ON source.intake_id=pb.intake_id AND source.document_id=pb.document_id
      WHERE pb.intake_id=p_intake_id
        AND pb.intake_id='73eaf092-888f-4004-b964-5a3dacbc036d'::uuid
        AND v_intake.intake_number='PIR-261205-0D9A8D'
        AND v_intake.policy_type='motor' AND v_intake.processing_lane='automation'
        AND v_intake.status IN ('processing','in_review')
        AND v_intake.assigned_to_profile_id IS NULL
        AND v_intake.final_policy_id IS NULL
        AND pb.operator_profile_id=v_actor AND pb.state='claimed'
        AND pb.reason='uiic_pb_tata_verified_split_gst_canonical_v1'
        AND original.operator_profile_id=v_actor AND original.state='review_required'
        AND original.failure_code='source_pdf_review'
        AND original.finished_at IS NOT NULL AND original.policy_id IS NULL
        AND original.document_id=pb.document_id
        AND original.extraction_fingerprint=pb.extraction_fingerprint
        AND q.state IN ('exception','verified')
        AND q.exception_codes IN
          (ARRAY['booking_review_required']::text[],ARRAY[]::text[])
        AND q.parser_id='united_india_gcv_punjab_split_gst_native_pdf'
        AND q.checks_passed=18
        AND q.document_id=pb.document_id
        AND q.extraction_fingerprint=pb.extraction_fingerprint
        AND q.extraction_fingerprint='f73ad041f7c5ff1c66b6763e55bcc4f068389156a7c61dd6df90bc3bd4f291a4'
        AND source.source_policy_number='2009003126P113722520'
        AND d.intake_id=p_intake_id AND d.is_current=true
        AND d.storage_bucket=v_intake.storage_bucket
        AND d.storage_path=v_intake.storage_path
        AND NOT EXISTS(
          SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=p_intake_id
        )
   )) then
    raise exception 'Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.';$new$;
BEGIN
 SELECT pg_get_functiondef(p.oid) INTO old_def
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname='finalize_policy_intake_motor_v1'
   AND pg_get_function_identity_arguments(p.oid)=
      'p_intake_id uuid, p_payload jsonb, p_expected_revision integer';
 IF old_def IS NULL OR md5(old_def)<>'fcbf3becd1c749e50194cd8b46cd032d'
 THEN RAISE EXCEPTION 'uiic_pb_tata_finalizer_function_drift'; END IF;
 IF (length(old_def)-length(replace(old_def,anchor,'')))<>length(anchor)
 THEN RAISE EXCEPTION 'uiic_pb_tata_finalizer_anchor_missing'; END IF;
 EXECUTE replace(old_def,anchor,replacement);
END;
$auth_patch$;
