-- Agent A EXACT 8E1C54: immutable third-stage human-proof-to-canonical-resume claim.
-- Candidate only. DO NOT apply in production or invoke on live intake.
-- Consumes neither prior auto attempt nor any existing other insurer claim.
CREATE TABLE public.policy_intake_ai_owner_verified_resume_claims(
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 extraction_fingerprint text NOT NULL CHECK(extraction_fingerprint~'^[a-f0-9]{64}$'),
 proof_event_id uuid NOT NULL UNIQUE REFERENCES public.policy_intake_ai_owner_review_events(event_id),
 operator_profile_id uuid NOT NULL REFERENCES public.profiles(id),
 previous_assignee uuid,
 state text NOT NULL DEFAULT 'claimed'
   CHECK(state IN ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 policy_id uuid,
 failure_code text,
 CHECK(
   (state='claimed' AND finished_at IS NULL AND policy_id IS NULL AND failure_code IS NULL)
   OR (state='booked' AND finished_at IS NOT NULL AND policy_id IS NOT NULL AND failure_code IS NULL)
   OR (state IN ('review_required','uncertain') AND finished_at IS NOT NULL
      AND policy_id IS NULL AND failure_code~'^[a-z0-9_]{1,80}$')
 )
);
ALTER TABLE public.policy_intake_ai_owner_verified_resume_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_owner_verified_resume_claims FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.policy_intake_ai_owner_verified_resume_claims TO service_role;

CREATE FUNCTION public.claim_agent_a_verified_owner_8e1c54_resume_v1(
 p_intake uuid,p_operator uuid,p_doc uuid,p_fingerprint text
) RETURNS boolean LANGUAGE plpgsql SET search_path TO public,pg_catalog
AS $fn$
DECLARE
 v_i public.policy_intake_requests%rowtype;
 v_q public.policy_intake_ai_processing_queue%rowtype;
 v_proof public.policy_intake_ai_verified_owner_resolutions%rowtype;
 v_vehicle public.vehicles%rowtype;
 v_name text;
 v_chassis text;
 v_policy_no text;
 v_assigned uuid;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required';END IF;
 IF p_fingerprint !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'invalid_resume_fingerprint';END IF;
 SELECT * INTO v_i FROM public.policy_intake_requests WHERE id=p_intake FOR UPDATE;
 IF v_i.id IS NULL OR v_i.intake_number<>'PIR-261202-8E1C54'
   OR v_i.status<>'in_review' OR v_i.final_policy_id IS NOT NULL
   OR v_i.processing_lane<>'automation'
   OR (v_i.assigned_to_profile_id IS NOT NULL AND v_i.assigned_to_profile_id<>p_operator)
 THEN RAISE EXCEPTION 'exact_unbooked_8e1c54_only';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=p_operator
  AND p.is_active AND p.role IN ('it_super_user','super_admin'))
 OR public._effective_privileged_rpc_access(p_operator,'manage_system')<>'approve'
 OR public._effective_privileged_rpc_access(p_operator,'review_policy_intakes') NOT IN ('edit','approve')
 OR public._effective_privileged_rpc_access(p_operator,'finalize_policy_intakes')<>'approve'
 OR public._effective_privileged_rpc_access(p_operator,'create_policies') NOT IN ('edit','approve')
 THEN RAISE EXCEPTION 'authorized_it_reviewer_required';END IF;
 SELECT * INTO v_q FROM public.policy_intake_ai_processing_queue
 WHERE intake_id=p_intake FOR UPDATE;
 IF v_q.state<>'verified' OR v_q.parser_id<>'icici_3005_n8n_native_pdf'
 OR v_q.checks_passed<>13 OR cardinality(v_q.exception_codes)<>0
 OR v_q.document_id IS DISTINCT FROM p_doc
 OR v_q.extraction_fingerprint IS DISTINCT FROM p_fingerprint
 OR NOT EXISTS(SELECT 1 FROM public.policy_intake_documents d
 WHERE d.id=p_doc AND d.intake_id=p_intake AND d.is_current
 AND d.storage_bucket=v_i.storage_bucket AND d.storage_path=v_i.storage_path)
 THEN RAISE EXCEPTION 'current_verified_pdf_or_queue_mismatch';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.policy_intake_ai_auto_booking_attempts a
 WHERE a.intake_id=p_intake AND a.document_id=p_doc
 AND a.extraction_fingerprint=p_fingerprint AND a.state='review_required'
 AND a.failure_code='vehicle_ownership' AND a.finished_at IS NOT NULL
 AND a.policy_id IS NULL)
 THEN RAISE EXCEPTION 'original_terminal_ownership_claim_required';END IF;
 SELECT * INTO v_proof FROM public.policy_intake_ai_verified_owner_resolutions
 WHERE intake_id=p_intake;
 IF v_proof.intake_id IS NULL OR v_proof.document_id IS DISTINCT FROM p_doc
 OR v_proof.extraction_fingerprint IS DISTINCT FROM p_fingerprint
 OR v_proof.verified_by IS DISTINCT FROM p_operator
 OR NOT EXISTS(SELECT 1 FROM public.policy_intake_ai_owner_review_events e
 WHERE e.event_id=v_proof.event_id AND e.intake_id=p_intake
 AND e.original_document_id=p_doc AND e.extraction_fingerprint=p_fingerprint
 AND e.reviewer_profile_id=p_operator AND e.action='verify_existing_owner'
 AND e.vehicle_id=v_proof.vehicle_id
 AND e.reviewed_vehicle_owner_id=v_proof.verified_customer_id)
 THEN RAISE EXCEPTION 'authorized_human_owner_proof_missing';END IF;
 SELECT * INTO v_vehicle FROM public.vehicles
 WHERE id=v_proof.vehicle_id FOR UPDATE;
 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_chassis
 FROM jsonb_array_elements(coalesce(v_i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='vehicle_chassis_number' LIMIT 1;
 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_name
 FROM jsonb_array_elements(coalesce(v_i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='insured_name' LIMIT 1;
 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_policy_no
 FROM jsonb_array_elements(coalesce(v_i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='policy_number' LIMIT 1;
 IF v_chassis IS NULL OR v_chassis='' OR v_name IS NULL OR v_name=''
 OR v_policy_no IS NULL OR v_policy_no=''
 OR v_vehicle.id IS NULL
 OR upper(regexp_replace(coalesce(v_vehicle.chassis_no,''),'[^A-Za-z0-9]','','g'))<>v_chassis
 OR v_vehicle.customer_id IS DISTINCT FROM v_proof.verified_customer_id
 OR (SELECT upper(regexp_replace(coalesce(c.company_name,c.contact_name,''),'[^A-Za-z0-9]','','g'))
   FROM public.customers c WHERE c.id=v_vehicle.customer_id) IS DISTINCT FROM v_name
 OR (SELECT count(*) FROM public.vehicles ve
   WHERE upper(regexp_replace(coalesce(ve.chassis_no,''),'[^A-Za-z0-9]','','g'))=v_chassis)<>1
 OR EXISTS(SELECT 1 FROM public.policies p WHERE p.policy_no_normalized=v_policy_no)
 THEN RAISE EXCEPTION 'owner_or_canonical_policy_identity_changed';END IF;
 v_assigned:=v_i.assigned_to_profile_id;
 INSERT INTO public.policy_intake_ai_owner_verified_resume_claims
 (intake_id,document_id,extraction_fingerprint,proof_event_id,
 operator_profile_id,previous_assignee)
 VALUES(p_intake,p_doc,p_fingerprint,v_proof.event_id,p_operator,v_assigned);
 -- Assign ONLY the authenticated authorizing operator to existing manual
 -- finalizer permissions. Vehicle/master customer ownership stays untouched.
 UPDATE public.policy_intake_requests
 SET assigned_to_profile_id=p_operator
 WHERE id=p_intake AND status='in_review' AND final_policy_id IS NULL
 AND (assigned_to_profile_id IS NULL OR assigned_to_profile_id=p_operator);
 IF NOT FOUND THEN RAISE EXCEPTION 'review_assignment_changed';END IF;
 RETURN true;
END $fn$;

CREATE FUNCTION public.finish_agent_a_verified_owner_8e1c54_resume_v1(
 p_intake uuid,p_operator uuid,p_state text,p_failure text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SET search_path TO public,pg_catalog
AS $fn$
DECLARE changed int;v_policy uuid;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required';END IF;
 IF p_state NOT IN ('booked','review_required','uncertain')
 OR (p_state='booked' AND p_failure IS NOT NULL)
 OR (p_state<>'booked' AND (p_failure IS NULL OR p_failure !~ '^[a-z0-9_]{1,80}$'))
 THEN RAISE EXCEPTION 'invalid_resume_final_state';END IF;
 SELECT final_policy_id INTO v_policy FROM public.policy_intake_requests i
 WHERE i.id=p_intake AND i.status=CASE WHEN p_state='booked' THEN 'completed' ELSE 'in_review' END
 FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'canonical_outcome_must_be_reconciled';END IF;
 IF p_state='booked' AND v_policy IS NULL THEN RAISE EXCEPTION 'canonical_policy_not_committed';END IF;
 IF p_state<>'booked' AND v_policy IS NOT NULL THEN RAISE EXCEPTION 'canonical_outcome_must_be_reconciled';END IF;
 UPDATE public.policy_intake_ai_owner_verified_resume_claims
 SET state=p_state,finished_at=now(),policy_id=CASE WHEN p_state='booked' THEN v_policy ELSE NULL END,
 failure_code=p_failure
 WHERE intake_id=p_intake AND operator_profile_id=p_operator AND state='claimed';
 GET DIAGNOSTICS changed=ROW_COUNT;
 RETURN changed=1;
END $fn$;
REVOKE ALL ON FUNCTION public.claim_agent_a_verified_owner_8e1c54_resume_v1(uuid,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_agent_a_verified_owner_8e1c54_resume_v1(uuid,uuid,uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.finish_agent_a_verified_owner_8e1c54_resume_v1(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_agent_a_verified_owner_8e1c54_resume_v1(uuid,uuid,text,text) TO service_role;
