-- One-use, source-pinned SECOND stage ONLY for United India motorcycle TP
-- PIR-261202-EF9191. First recovery reached the pre-read Extraction guard;
-- it produced no policy, no PDF reread and no canonical transaction.
-- DO NOT execute before the matching server actions + worker are live.
CREATE TABLE public.policy_intake_ai_uiic_ef9191_second_stage_attempts (
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 operator_profile_id uuid NOT NULL,
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 extraction_fingerprint text NOT NULL CHECK(extraction_fingerprint ~ '^[a-f0-9]{64}$'),
 reason text NOT NULL DEFAULT 'stale_uiic_motorcycle_name_extraction_gate_v1'
   CHECK(reason='stale_uiic_motorcycle_name_extraction_gate_v1'),
 state text NOT NULL DEFAULT 'claimed'
   CHECK(state IN ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz NOT NULL DEFAULT now(),finished_at timestamptz,
 policy_id uuid,failure_code text,
 CONSTRAINT uiic_ef9191_terminal CHECK (
  (state='claimed' AND finished_at IS NULL AND policy_id IS NULL AND failure_code IS NULL)
  OR(state='booked' AND finished_at IS NOT NULL AND policy_id IS NOT NULL AND failure_code IS NULL)
  OR(state IN ('review_required','uncertain') AND finished_at IS NOT NULL
    AND policy_id IS NULL AND failure_code ~ '^[a-z0-9_]{1,80}$')
 )
);
ALTER TABLE public.policy_intake_ai_uiic_ef9191_second_stage_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_uiic_ef9191_second_stage_attempts FROM public,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.policy_intake_ai_uiic_ef9191_second_stage_attempts TO service_role;

CREATE FUNCTION public.claim_ai_auto_booking_uiic_ef9191_second_stage_v1(
 p_operator_profile_id uuid,p_limit integer DEFAULT 1
) RETURNS TABLE(intake_id uuid,document_id uuid,extraction_fingerprint text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public','pg_catalog'
AS $claim$
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
 IF p_operator_profile_id IS NULL OR p_limit<>1 THEN
  RAISE EXCEPTION 'uiic_ef9191_invalid_second_stage_parameters'; END IF;
 RETURN QUERY WITH eligible AS MATERIALIZED (
  SELECT q.intake_id,q.document_id,q.extraction_fingerprint
  FROM public.policy_intake_requests i
  JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
  JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
    AND d.is_current=true AND d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path
  JOIN public.policy_intake_ai_auto_booking_attempts original ON original.intake_id=i.id
    AND original.document_id=q.document_id AND original.extraction_fingerprint=q.extraction_fingerprint
  JOIN public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries first_attempt
    ON first_attempt.intake_id=i.id AND first_attempt.document_id=q.document_id
    AND first_attempt.extraction_fingerprint=q.extraction_fingerprint
  JOIN public.policy_intake_ai_uiic_motorcycle_tp_canonical_replays source_replay
    ON source_replay.intake_id=i.id AND source_replay.document_id=q.document_id
  JOIN public.policy_intake_onboarding_drafts draft ON draft.intake_id=i.id
  WHERE i.id='7e874e1e-37da-4cf1-9cb4-85bfd44e48e9'::uuid
    AND i.intake_number='PIR-261202-EF9191'
    AND q.document_id='bb044cb4-f102-4b8a-be92-14b3a62a5875'::uuid
    AND q.extraction_fingerprint='879fc46e99f55d2f6b086da1a257fcb8f0c31033dfa358bb60f798df361ea9da'
    AND i.policy_type='motor' AND i.processing_lane='automation'
    AND i.status='in_review' AND i.ocr_status='completed'
    AND i.assigned_to_profile_id IS NULL AND i.matched_customer_id IS NULL AND i.final_policy_id IS NULL
    AND q.state='exception' AND q.exception_codes=ARRAY['insured_name_mismatch']::text[]
    AND q.last_error_code='bulk_conversion_review_required'
    AND q.parser_id='united_india_motorcycle_tp_native_pdf' AND q.checks_passed=17
    AND q.lease_id IS NULL AND q.leased_until IS NULL
    AND original.operator_profile_id=p_operator_profile_id
    AND original.state='review_required' AND original.failure_code='commercial_identity_review'
    AND original.finished_at IS NOT NULL AND original.policy_id IS NULL
    AND first_attempt.operator_profile_id=p_operator_profile_id
    AND first_attempt.state='review_required' AND first_attempt.failure_code='extraction_review'
    AND first_attempt.policy_id IS NULL AND first_attempt.finished_at IS NOT NULL
    AND first_attempt.recovery_reason='uiic_motorcycle_tp_twp_class_parity_v1'
    AND draft.revision=2 AND coalesce(draft.draft_payload->>'insuredName','')=''
    AND draft.draft_payload->>'vehicleClass'='TWP'
    AND draft.draft_payload->>'policyProduct'='Third Party'
    AND (SELECT count(*) FROM jsonb_array_elements(i.ocr_fields) x WHERE x->>'key'='insured_name')=1
    AND (SELECT count(*) FROM jsonb_array_elements(i.ocr_fields) x
      WHERE x->>'key'='insured_name' AND x->>'evidence'='UIIC original insured name'
      AND x->>'page' IS NULL AND length(trim(x->>'value')) BETWEEN 2 AND 120
      AND trim(x->>'value') ~ '^[[:alpha:]]'
      AND trim(x->>'value') !~* '^(N/A|NA|UNKNOWN|CUSTOMER|INSURED)$')=1
    AND (SELECT count(*) FROM public.customers c
       WHERE right(regexp_replace(c.phone,'[^0-9]','','g'),10)
         =right(regexp_replace(i.customer_mobile,'[^0-9]','','g'),10))=3
    AND NOT EXISTS (
      SELECT 1 FROM public.customers c
      CROSS JOIN LATERAL (SELECT upper(regexp_replace(trim(x->>'value'),'[[:space:]]+',' ','g')) insured
         FROM jsonb_array_elements(i.ocr_fields) x WHERE x->>'key'='insured_name') pdf
      WHERE right(regexp_replace(c.phone,'[^0-9]','','g'),10)
        =right(regexp_replace(i.customer_mobile,'[^0-9]','','g'),10)
      AND (upper(regexp_replace(trim(coalesce(c.contact_name,'')),'[[:space:]]+',' ','g'))=pdf.insured
       OR upper(regexp_replace(trim(coalesce(c.company_name,'')),'[[:space:]]+',' ','g'))=pdf.insured)
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.policies p WHERE
      upper(regexp_replace(coalesce(p.policy_no,''),'[^A-Za-z0-9]','','g'))
       =upper(regexp_replace((SELECT x->>'value' FROM jsonb_array_elements(i.ocr_fields) x
         WHERE x->>'key'='policy_number'),'[^A-Za-z0-9]','','g'))
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.vehicles v WHERE
        upper(regexp_replace(coalesce(v.chassis_no,''),'[^A-Za-z0-9]','','g'))
          =upper(regexp_replace((SELECT x->>'value' FROM jsonb_array_elements(i.ocr_fields) x
            WHERE x->>'key'='vehicle_chassis_number'),'[^A-Za-z0-9]','','g'))
      OR upper(regexp_replace(coalesce(v.vehicle_no,''),'[^A-Za-z0-9]','','g'))
          =upper(regexp_replace((SELECT x->>'value' FROM jsonb_array_elements(i.ocr_fields) x
            WHERE x->>'key'='vehicle_registration_number'),'[^A-Za-z0-9]','','g'))
      OR upper(regexp_replace(coalesce(v.engine_no,''),'[^A-Za-z0-9]','','g'))
          =upper(regexp_replace((SELECT x->>'value' FROM jsonb_array_elements(i.ocr_fields) x
            WHERE x->>'key'='vehicle_engine_number'),'[^A-Za-z0-9]','','g'))
    )
    AND NOT EXISTS (SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=i.id)
    AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_uiic_ef9191_second_stage_attempts prev WHERE prev.intake_id=i.id)
  FOR UPDATE OF q SKIP LOCKED
 ), inserted AS (
  INSERT INTO public.policy_intake_ai_uiic_ef9191_second_stage_attempts AS repair
    (intake_id,operator_profile_id,document_id,extraction_fingerprint)
  SELECT e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
  FROM eligible e ON CONFLICT DO NOTHING
  RETURNING repair.intake_id,repair.document_id,repair.extraction_fingerprint
 )
 SELECT a.intake_id,a.document_id,a.extraction_fingerprint FROM inserted a;
END;
$claim$;
REVOKE ALL ON FUNCTION public.claim_ai_auto_booking_uiic_ef9191_second_stage_v1(uuid,integer)
 FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_auto_booking_uiic_ef9191_second_stage_v1(uuid,integer) TO service_role;

CREATE FUNCTION public.finish_ai_auto_booking_uiic_ef9191_second_stage_v1(
 p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
 p_policy_id uuid DEFAULT NULL,p_failure_code text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public','pg_catalog'
AS $finish$
DECLARE changed integer;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
 IF p_state NOT IN ('booked','review_required','uncertain') THEN
  RAISE EXCEPTION 'uiic_ef9191_invalid_second_stage_result'; END IF;
 IF p_state='booked' AND (p_policy_id IS NULL OR p_failure_code IS NOT NULL
  OR NOT EXISTS(SELECT 1 FROM public.policy_intake_requests i
    JOIN public.policies p ON p.id=i.final_policy_id
    JOIN public.policy_documents pd ON pd.policy_id=p.id AND pd.source_intake_id=i.id
    WHERE i.id=p_intake_id AND i.status='completed' AND i.final_policy_id=p_policy_id))
 THEN RAISE EXCEPTION 'uiic_ef9191_not_canonically_booked'; END IF;
 IF p_state<>'booked' AND (p_policy_id IS NOT NULL OR p_failure_code IS NULL
   OR p_failure_code !~ '^[a-z0-9_]{1,80}$') THEN
  RAISE EXCEPTION 'uiic_ef9191_invalid_review_result'; END IF;
 UPDATE public.policy_intake_ai_uiic_ef9191_second_stage_attempts a
 SET state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
 WHERE a.intake_id=p_intake_id AND a.document_id=p_document_id
   AND a.extraction_fingerprint=p_fingerprint AND a.state='claimed';
 GET DIAGNOSTICS changed=ROW_COUNT;
 RETURN changed=1;
END;
$finish$;
REVOKE ALL ON FUNCTION public.finish_ai_auto_booking_uiic_ef9191_second_stage_v1(uuid,uuid,text,text,uuid,text)
 FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_ai_auto_booking_uiic_ef9191_second_stage_v1(uuid,uuid,text,text,uuid,text)
 TO service_role;

-- Make finalizer authorization additive and drift-pinned; it only authorizes
-- the exact current-doc claimed stage-two attempt after freshly verified PDF
-- handoff. Original review and first recovery remain terminal and immutable.
DO $rewrite$
DECLARE
 old_body text;
 anchor text:='   )) then'||chr(10)||
 '    raise exception ''Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.'';';
 replacement text:=$auth$
   ) AND NOT EXISTS (
     SELECT 1 FROM public.policy_intake_ai_uiic_ef9191_second_stage_attempts stage2
     JOIN public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries stage1
       ON stage1.intake_id=stage2.intake_id
     JOIN public.policy_intake_ai_auto_booking_attempts original
       ON original.intake_id=stage2.intake_id
     JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=stage2.intake_id
     JOIN public.policy_intake_documents d ON d.id=stage2.document_id
     WHERE stage2.intake_id=p_intake_id
       AND stage2.intake_id='7e874e1e-37da-4cf1-9cb4-85bfd44e48e9'::uuid
       AND v_intake.intake_number='PIR-261202-EF9191'
       AND v_intake.policy_type='motor' AND v_intake.processing_lane='automation'
       AND v_intake.status='in_review' AND v_intake.assigned_to_profile_id IS NULL
       AND v_intake.final_policy_id IS NULL
       AND stage2.operator_profile_id=v_actor AND stage2.state='claimed'
       AND stage2.reason='stale_uiic_motorcycle_name_extraction_gate_v1'
       AND stage1.operator_profile_id=v_actor AND stage1.state='review_required'
       AND stage1.failure_code='extraction_review'
       AND stage1.policy_id IS NULL AND stage1.finished_at IS NOT NULL
       AND stage1.document_id=stage2.document_id
       AND stage1.extraction_fingerprint=stage2.extraction_fingerprint
       AND original.operator_profile_id=v_actor AND original.state='review_required'
       AND original.failure_code='commercial_identity_review'
       AND original.policy_id IS NULL AND original.finished_at IS NOT NULL
       AND original.document_id=stage2.document_id
       AND original.extraction_fingerprint=stage2.extraction_fingerprint
       AND q.state='verified' AND cardinality(q.exception_codes)=0
       AND q.parser_id='united_india_motorcycle_tp_native_pdf'
       AND q.checks_passed=17 AND q.document_id=stage2.document_id
       AND q.extraction_fingerprint=stage2.extraction_fingerprint
       AND d.intake_id=p_intake_id AND d.is_current=true
       AND d.storage_bucket=v_intake.storage_bucket
       AND d.storage_path=v_intake.storage_path
       AND NOT EXISTS(SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=p_intake_id)
   )) then
    raise exception 'Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.';$auth$;
BEGIN
 SELECT pg_get_functiondef(p.oid) INTO old_body
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname='finalize_policy_intake_motor_v1'
  AND pg_get_function_identity_arguments(p.oid)=
   'p_intake_id uuid, p_payload jsonb, p_expected_revision integer';
 IF old_body IS NULL OR md5(old_body)<>'2c91491eaa28ad9a45b49049ab3d4c02'
 THEN RAISE EXCEPTION 'uiic_ef9191_second_stage_finalizer_drift'; END IF;
 IF (length(old_body)-length(replace(old_body,anchor,'')))<>length(anchor)
 THEN RAISE EXCEPTION 'uiic_ef9191_second_stage_finalizer_anchor_missing'; END IF;
 EXECUTE replace(old_body,anchor,replacement);
END;
$rewrite$;
