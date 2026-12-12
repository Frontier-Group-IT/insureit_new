-- INSUREIT / 12 Dec 2026: exact B50EE3 pre-commit source recovery.
-- Never update/delete the original immutable auto-booking ledger.
-- Does not book a policy; only creates one irreversible claim for the EXISTING canonical worker.
CREATE TABLE IF NOT EXISTS public.policy_intake_ai_digit_b50ee3_recovery_attempts (
  intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
  operator_profile_id uuid NOT NULL,
  document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
  extraction_fingerprint text NOT NULL
    CHECK (extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text NOT NULL DEFAULT 'claimed'
    CHECK (state IN ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text,
  CONSTRAINT digit_b50ee3_result_consistency CHECK (
    (state='claimed' AND policy_id IS NULL AND finished_at IS NULL)
    OR (state='booked' AND policy_id IS NOT NULL AND finished_at IS NOT NULL AND failure_code IS NULL)
    OR (state IN ('review_required','uncertain') AND policy_id IS NULL AND finished_at IS NOT NULL
      AND failure_code ~ '^[a-z0-9_]{1,80}$')
  )
);
ALTER TABLE public.policy_intake_ai_digit_b50ee3_recovery_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.policy_intake_ai_digit_b50ee3_recovery_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT,INSERT,UPDATE ON TABLE public.policy_intake_ai_digit_b50ee3_recovery_attempts TO service_role;

CREATE OR REPLACE FUNCTION public.claim_ai_auto_booking_digit_b50ee3_once_v1(
  p_operator_profile_id uuid, p_limit integer DEFAULT 1)
RETURNS TABLE(intake_id uuid, document_id uuid, extraction_fingerprint text)
LANGUAGE plpgsql SECURITY INVOKER
SET search_path TO 'public','pg_catalog'
AS $fn$
BEGIN
  IF current_user <> 'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
  IF p_operator_profile_id IS NULL OR p_limit<>1 THEN RAISE EXCEPTION 'invalid_claim_parameters'; END IF;
  RETURN QUERY
  WITH eligible AS (
    SELECT q.intake_id,q.document_id,q.extraction_fingerprint
    FROM public.policy_intake_requests i
    JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
    JOIN public.policy_intake_documents d ON d.id=q.document_id
      AND d.intake_id=i.id AND d.is_current=true
      AND d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path
    JOIN public.policy_intake_ai_auto_booking_attempts a ON a.intake_id=i.id
      AND a.document_id=q.document_id AND a.extraction_fingerprint=q.extraction_fingerprint
    JOIN public.policy_intake_onboarding_drafts draft ON draft.intake_id=i.id
    WHERE i.id='3d3130ea-1fa5-4ac8-b4a0-c9aab70ce204'::uuid
      AND i.intake_number='PIR-261210-B50EE3'
      AND i.policy_type='motor' AND i.processing_lane='automation'
      AND i.status='in_review' AND i.assigned_to_profile_id IS NULL AND i.final_policy_id IS NULL
      AND q.document_id='37c51700-80fd-439d-a3e1-3f0554508741'::uuid
      AND q.state='verified' AND cardinality(q.exception_codes)=0
      AND q.parser_id='go_digit_jcb_new_unregistered_native_pdf' AND q.checks_passed=18
      AND q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      AND draft.revision=1
      AND draft.draft_payload->>'registrationMode'='unregistered'
      AND draft.draft_payload->>'vehicleClass'='MISD'
      AND draft.draft_payload->>'policyProduct'='Package'
      AND draft.draft_payload->>'make'='JCB'
      AND draft.draft_payload->>'fuelType'='Diesel'
      AND draft.draft_payload->>'policyNo'='D314481275'
      AND draft.draft_payload->>'chassisNo'='RAJ3DXS5E03670567'
      AND draft.draft_payload->>'issuanceDate'='2026-12-10'
      AND draft.draft_payload->>'cpaOpted'='Yes'
      AND (draft.draft_payload->>'od')::numeric=4806.02
      AND (draft.draft_payload->>'tp')::numeric=7317
      AND (draft.draft_payload->>'cpa')::numeric=330
      AND a.operator_profile_id=p_operator_profile_id
      AND a.state='review_required' AND a.failure_code='extraction_review'
      AND a.finished_at IS NOT NULL AND a.policy_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM public.policies p
        WHERE regexp_replace(upper(coalesce(p.policy_no_normalized,p.policy_no,'')),'[^A-Z0-9]','','g')='D314481275')
      AND NOT EXISTS (SELECT 1 FROM public.policy_endorsement_numbers e
        WHERE e.normalized_number='D314481275')
      AND NOT EXISTS (SELECT 1 FROM public.policies p
        JOIN public.vehicles v ON v.id=p.vehicle_id
        WHERE regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')='RAJ3DXS5E03670567')
      AND NOT EXISTS (SELECT 1 FROM public.policy_documents pd
        WHERE pd.source_intake_id=i.id OR pd.source_intake_document_id=q.document_id)
      AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_canonical_recovery_attempts p WHERE p.intake_id=i.id)
      AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_reconciled_recovery_attempts p WHERE p.intake_id=i.id)
      AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_auto_booking_recovery_attempts p WHERE p.intake_id=i.id)
      AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_stranded_claim_recovery p WHERE p.intake_id=i.id)
      AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_digit_b50ee3_recovery_attempts p WHERE p.intake_id=i.id)
    ORDER BY i.created_at, i.id LIMIT 1 FOR UPDATE OF i SKIP LOCKED
  ), inserted AS (
    INSERT INTO public.policy_intake_ai_digit_b50ee3_recovery_attempts AS claim
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    SELECT e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint FROM eligible e
    ON CONFLICT (intake_id) DO NOTHING
    RETURNING claim.intake_id,claim.document_id,claim.extraction_fingerprint
  ) SELECT inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint FROM inserted;
END $fn$;

CREATE OR REPLACE FUNCTION public.finish_ai_auto_booking_digit_b50ee3_once_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid DEFAULT NULL,p_failure_code text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER
SET search_path TO 'public','pg_catalog'
AS $fn$
DECLARE changed integer;
BEGIN
  IF current_user <> 'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
  IF p_state NOT IN ('booked','review_required','uncertain') THEN RAISE EXCEPTION 'invalid_attempt_result'; END IF;
  IF p_state='booked' AND (p_policy_id IS NULL OR p_failure_code IS NOT NULL)
  THEN RAISE EXCEPTION 'invalid_booked_result'; END IF;
  IF p_state<>'booked' AND (p_policy_id IS NOT NULL OR p_failure_code IS NULL OR p_failure_code !~ '^[a-z0-9_]{1,80}$')
  THEN RAISE EXCEPTION 'invalid_review_result'; END IF;
  UPDATE public.policy_intake_ai_digit_b50ee3_recovery_attempts r
    SET state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  WHERE r.intake_id=p_intake_id
    AND p_intake_id='3d3130ea-1fa5-4ac8-b4a0-c9aab70ce204'::uuid
    AND r.document_id=p_document_id AND r.extraction_fingerprint=p_fingerprint AND r.state='claimed';
  GET DIAGNOSTICS changed=ROW_COUNT;
  RETURN changed=1;
END $fn$;

REVOKE ALL ON FUNCTION public.claim_ai_auto_booking_digit_b50ee3_once_v1(uuid,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.finish_ai_auto_booking_digit_b50ee3_once_v1(uuid,uuid,text,text,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_auto_booking_digit_b50ee3_once_v1(uuid,integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.finish_ai_auto_booking_digit_b50ee3_once_v1(uuid,uuid,text,text,uuid,text) TO service_role;
