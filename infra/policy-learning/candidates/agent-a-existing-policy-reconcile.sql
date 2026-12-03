-- AGENT A CANDIDATE ONLY. Do NOT apply to production absent separate release approval.
-- Two exact already-booked intakes; no canonical policy/customer/vehicle/premium/financial changes.
CREATE TABLE public.policy_intake_ai_existing_policy_reconciliations (
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 existing_policy_id uuid NOT NULL REFERENCES public.policies(id),
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 extraction_fingerprint text NOT NULL,
 resolved_by uuid NOT NULL REFERENCES public.profiles(id),
 resolved_at timestamptz NOT NULL DEFAULT now(),
 disposition text NOT NULL DEFAULT 'existing_policy_exact_identity'
   CHECK (disposition='existing_policy_exact_identity')
);
ALTER TABLE public.policy_intake_ai_existing_policy_reconciliations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.policy_intake_ai_existing_policy_reconciliations FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON TABLE public.policy_intake_ai_existing_policy_reconciliations TO service_role;

CREATE FUNCTION public.reconcile_agent_a_existing_policy_v1(
 p_intake uuid,p_actor uuid,p_policy uuid,p_document uuid,p_fingerprint text
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO public,pg_catalog
AS $fn$
DECLARE
 v_intake public.policy_intake_requests%rowtype;
 v_policy public.policies%rowtype;
 v_document public.policy_intake_documents%rowtype;
 v_queue public.policy_intake_ai_processing_queue%rowtype;
 v_previous public.policy_intake_ai_existing_policy_reconciliations%rowtype;
 v_insurer text;
 v_customer text;
 v_policy_no text;
 v_chassis text;
 v_engine text;
 v_start text;
 v_end text;
 v_issuance text;
 v_registered_name text;
 v_registered_engine text;
 v_copy_count integer;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required';END IF;
 IF p_intake IS NULL OR p_actor IS NULL OR p_policy IS NULL OR p_document IS NULL
 OR p_fingerprint !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'invalid_reconciliation_parameters';END IF;
 SELECT * INTO v_intake FROM public.policy_intake_requests WHERE id=p_intake FOR UPDATE;
 IF NOT FOUND OR v_intake.intake_number NOT IN ('PIR-261124-90C2DE','PIR-261121-C4AE25')
 THEN RAISE EXCEPTION 'intake_out_of_exact_reconciliation_scope';END IF;
 -- Human-assigned intakes are never silently taken over by an automation actor.
 IF v_intake.processing_lane<>'manual'
 OR v_intake.assigned_to_profile_id IS DISTINCT FROM p_actor
 OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND is_active)
 OR public._effective_privileged_rpc_access(p_actor,'create_policies')<>'approve'
 OR public._effective_privileged_rpc_access(p_actor,'finalize_policy_intakes')<>'approve'
 THEN RAISE EXCEPTION 'authorized_assigned_reviewer_required';END IF;

 SELECT * INTO v_previous FROM public.policy_intake_ai_existing_policy_reconciliations WHERE intake_id=p_intake;
 IF FOUND THEN
  IF v_previous.existing_policy_id=p_policy AND v_previous.document_id=p_document
  AND v_previous.extraction_fingerprint=p_fingerprint
  AND v_previous.resolved_by=p_actor
  AND v_intake.final_policy_id=p_policy AND v_intake.status='completed'
  THEN RETURN jsonb_build_object('ok',true,'existingPolicyId',p_policy,'alreadyReconciled',true);END IF;
  RAISE EXCEPTION 'immutable_reconciliation_already_exists';
 END IF;

 IF v_intake.status<>'in_review' OR v_intake.final_policy_id IS NOT NULL
 THEN RAISE EXCEPTION 'intake_already_finalized_or_not_reviewable';END IF;

 SELECT * INTO v_queue FROM public.policy_intake_ai_processing_queue
 WHERE intake_id=p_intake FOR UPDATE;
 SELECT * INTO v_document FROM public.policy_intake_documents
 WHERE id=p_document AND intake_id=p_intake AND is_current=true FOR SHARE;
 IF v_document.id IS NULL OR v_queue.document_id IS DISTINCT FROM p_document
 OR v_queue.extraction_fingerprint IS DISTINCT FROM p_fingerprint
 OR v_queue.state<>'verified' OR cardinality(v_queue.exception_codes)<>0
 OR v_document.storage_bucket IS DISTINCT FROM v_intake.storage_bucket
 OR v_document.storage_path IS DISTINCT FROM v_intake.storage_path
 THEN RAISE EXCEPTION 'current_verified_document_or_fingerprint_mismatch';END IF;

 SELECT * INTO v_policy FROM public.policies WHERE id=p_policy FOR UPDATE;
 IF v_policy.id IS NULL OR v_policy.status<>'active'
 THEN RAISE EXCEPTION 'existing_active_policy_required';END IF;

 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_policy_no
 FROM jsonb_array_elements(coalesce(v_intake.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='policy_number' LIMIT 1;
 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_insurer
 FROM jsonb_array_elements(coalesce(v_intake.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='insurer_name' LIMIT 1;
 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_customer
 FROM jsonb_array_elements(coalesce(v_intake.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='insured_name' LIMIT 1;
 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_chassis
 FROM jsonb_array_elements(coalesce(v_intake.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='vehicle_chassis_number' LIMIT 1;
 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_engine
 FROM jsonb_array_elements(coalesce(v_intake.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='vehicle_engine_number' LIMIT 1;
 SELECT f->>'value' INTO v_start FROM jsonb_array_elements(coalesce(v_intake.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='policy_start_date' LIMIT 1;
 SELECT f->>'value' INTO v_end FROM jsonb_array_elements(coalesce(v_intake.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='policy_end_date' LIMIT 1;
 SELECT f->>'value' INTO v_issuance FROM jsonb_array_elements(coalesce(v_intake.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='policy_issuance_date' LIMIT 1;

 -- Fail closed on missing identity. Do not infer or change the original issuance date.
 IF v_policy_no IS NULL OR v_policy_no='' OR v_insurer IS NULL OR v_insurer=''
 OR v_customer IS NULL OR v_customer='' OR v_chassis IS NULL OR v_chassis=''
 OR v_start IS NULL OR v_end IS NULL OR v_issuance IS NULL
 THEN RAISE EXCEPTION 'original_source_identity_incomplete';END IF;
 IF v_policy.policy_no_normalized IS DISTINCT FROM v_policy_no
 OR v_policy.start_date::text<>v_start OR v_policy.end_date::text<>v_end
 OR v_policy.issuance_date::text<>v_issuance
 OR (SELECT upper(regexp_replace(ic.name,'[^A-Za-z0-9]','','g'))
 FROM public.insurance_companies ic WHERE ic.id=v_policy.insurance_company_id) IS DISTINCT FROM v_insurer
 OR (SELECT upper(regexp_replace(coalesce(c.company_name,c.contact_name,''),'[^A-Za-z0-9]','','g'))
 FROM public.customers c WHERE c.id=v_policy.customer_id) IS DISTINCT FROM v_customer
 THEN RAISE EXCEPTION 'policy_insurer_customer_coverage_identity_mismatch';END IF;
 SELECT upper(regexp_replace(coalesce(ve.chassis_no,''),'[^A-Za-z0-9]','','g')),
 upper(regexp_replace(coalesce(ve.engine_no,''),'[^A-Za-z0-9]','','g'))
 INTO v_registered_name,v_registered_engine FROM public.vehicles ve WHERE ve.id=v_policy.vehicle_id;
 IF v_registered_name IS DISTINCT FROM v_chassis
 OR (v_engine IS NOT NULL AND v_engine<>'' AND v_registered_engine IS DISTINCT FROM v_engine)
 THEN RAISE EXCEPTION 'existing_vehicle_chassis_engine_mismatch';END IF;
 IF (SELECT count(*) FROM public.policies WHERE policy_no_normalized=v_policy_no AND status='active')<>1
 THEN RAISE EXCEPTION 'nonunique_existing_policy_number';END IF;
 SELECT count(*) INTO v_copy_count FROM public.policy_documents pd
 WHERE pd.policy_id=p_policy AND pd.storage_bucket IS NOT NULL AND pd.storage_path IS NOT NULL
 AND length(btrim(pd.storage_path))>0 AND pd.document_type IN ('policy_copy','Policy Copy','policy','Policy');
 IF v_copy_count<1 THEN RAISE EXCEPTION 'existing_policy_copy_missing';END IF;
 -- Recheck source and final policy under the row locks before one idempotent link.
 INSERT INTO public.policy_intake_ai_existing_policy_reconciliations
 (intake_id,existing_policy_id,document_id,extraction_fingerprint,resolved_by)
 VALUES(p_intake,p_policy,p_document,p_fingerprint,p_actor);
 UPDATE public.policy_intake_requests
 SET status='completed',final_policy_id=p_policy,finalized_by_profile_id=p_actor,
 finalized_at=now(),attention_reason=NULL,updated_at=now()
 WHERE id=p_intake AND status='in_review' AND final_policy_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'intake_concurrently_changed';END IF;
 RETURN jsonb_build_object('ok',true,'existingPolicyId',p_policy,'alreadyReconciled',false);
END
$fn$;
REVOKE ALL ON FUNCTION public.reconcile_agent_a_existing_policy_v1(uuid,uuid,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_agent_a_existing_policy_v1(uuid,uuid,uuid,uuid,text) TO service_role;
