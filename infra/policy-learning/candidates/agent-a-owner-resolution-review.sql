-- Candidate for exact Agent A ownership conflicts, never a production migration without review.
-- The original terminal attempt is immutable. This does NOT transfer a vehicle,
-- reset a claim, book a policy, unassign a human, or change the intake state.
CREATE TABLE public.policy_intake_ai_owner_review_events (
 event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 intake_id uuid NOT NULL REFERENCES public.policy_intake_requests(id),
 original_document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 extraction_fingerprint text NOT NULL,
 vehicle_id uuid NOT NULL REFERENCES public.vehicles(id),
 reviewed_vehicle_owner_id uuid NOT NULL REFERENCES public.customers(id),
 reviewer_profile_id uuid NOT NULL REFERENCES public.profiles(id),
 action text NOT NULL CHECK (action IN ('hold_conflict','verify_existing_owner')),
 evidence_reference text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.policy_intake_ai_verified_owner_resolutions (
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 event_id uuid NOT NULL UNIQUE REFERENCES public.policy_intake_ai_owner_review_events(event_id),
 vehicle_id uuid NOT NULL REFERENCES public.vehicles(id),
 verified_customer_id uuid NOT NULL REFERENCES public.customers(id),
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 extraction_fingerprint text NOT NULL,
 verified_by uuid NOT NULL REFERENCES public.profiles(id),
 verified_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.policy_intake_ai_owner_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policy_intake_ai_verified_owner_resolutions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_owner_review_events FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.policy_intake_ai_verified_owner_resolutions FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.policy_intake_ai_owner_review_events TO service_role;
GRANT SELECT,INSERT ON public.policy_intake_ai_verified_owner_resolutions TO service_role;

CREATE FUNCTION public.agent_a_review_existing_vehicle_owner_v1(
 p_intake uuid,p_actor uuid,p_document uuid,p_fingerprint text,
 p_vehicle uuid,p_selected_customer uuid,p_action text,p_evidence_reference text
) RETURNS jsonb LANGUAGE plpgsql SET search_path TO public,pg_catalog
AS $fn$
DECLARE
 v_i public.policy_intake_requests%rowtype;
 v_q public.policy_intake_ai_processing_queue%rowtype;
 v_d public.policy_intake_documents%rowtype;
 v_v public.vehicles%rowtype;
 v_source_insured text;
 v_source_chassis text;
 v_current_owner text;
 v_event uuid;
 v_verified public.policy_intake_ai_verified_owner_resolutions%rowtype;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required';END IF;
 IF p_action NOT IN ('hold_conflict','verify_existing_owner') OR
 p_evidence_reference IS NULL OR p_evidence_reference !~ '^[A-Za-z0-9][A-Za-z0-9_:/.-]{7,119}$'
 OR p_fingerprint !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'invalid_review_arguments';END IF;
 SELECT * INTO v_i FROM public.policy_intake_requests WHERE id=p_intake FOR UPDATE;
 IF v_i.id IS NULL OR v_i.intake_number NOT IN (
   'PIR-261202-8E1C54','PIR-261127-863F68','PIR-261127-7222F7')
 OR v_i.status<>'in_review' OR v_i.final_policy_id IS NOT NULL
 THEN RAISE EXCEPTION 'case_not_open_for_ownership_review';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles x WHERE x.id=p_actor AND x.is_active)
 OR public._effective_privileged_rpc_access(p_actor,'review_policy_intakes')
 NOT IN ('edit','approve') THEN RAISE EXCEPTION 'authorized_reviewer_required';END IF;
 IF v_i.assigned_to_profile_id IS NOT NULL AND v_i.assigned_to_profile_id<>p_actor
 THEN RAISE EXCEPTION 'human_assignment_is_immutable';END IF;
 IF v_i.assigned_to_profile_id IS NULL AND NOT EXISTS(
  SELECT 1 FROM public.profiles x WHERE x.id=p_actor
  AND x.is_active AND x.role IN ('it_super_user','super_admin')
 ) THEN RAISE EXCEPTION 'unassigned_intake_requires_it_administrator';END IF;
 SELECT * INTO v_q FROM public.policy_intake_ai_processing_queue WHERE intake_id=p_intake FOR UPDATE;
 SELECT * INTO v_d FROM public.policy_intake_documents
 WHERE id=p_document AND intake_id=p_intake AND is_current=true FOR SHARE;
 IF v_d.id IS NULL OR v_q.document_id IS DISTINCT FROM v_d.id
 OR v_q.extraction_fingerprint IS DISTINCT FROM p_fingerprint
 OR v_q.state<>'verified' OR v_q.parser_id<>'icici_3005_n8n_native_pdf'
 OR v_q.checks_passed<>13 OR cardinality(v_q.exception_codes)<>0
 OR v_d.storage_bucket IS DISTINCT FROM v_i.storage_bucket
 OR v_d.storage_path IS DISTINCT FROM v_i.storage_path
 THEN RAISE EXCEPTION 'verified_current_source_changed';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.policy_intake_ai_auto_booking_attempts a
 WHERE a.intake_id=p_intake AND a.state='review_required'
 AND a.failure_code='vehicle_ownership' AND a.finished_at IS NOT NULL
 AND a.policy_id IS NULL AND a.document_id=p_document
 AND a.extraction_fingerprint=p_fingerprint)
 THEN RAISE EXCEPTION 'immutable_original_ownership_review_missing';END IF;
 SELECT * INTO v_v FROM public.vehicles WHERE id=p_vehicle FOR UPDATE;
 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_source_insured
 FROM jsonb_array_elements(coalesce(v_i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='insured_name' LIMIT 1;
 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_source_chassis
 FROM jsonb_array_elements(coalesce(v_i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='vehicle_chassis_number' LIMIT 1;
 IF v_source_insured IS NULL OR v_source_insured='' OR v_source_chassis IS NULL
 OR v_source_chassis='' OR v_v.id IS NULL
 OR upper(regexp_replace(coalesce(v_v.chassis_no,''),'[^A-Za-z0-9]','','g'))<>v_source_chassis
 OR (SELECT count(*) FROM public.vehicles x
 WHERE upper(regexp_replace(coalesce(x.chassis_no,''),'[^A-Za-z0-9]','','g'))=v_source_chassis)<>1
 OR v_v.customer_id IS NULL
 THEN RAISE EXCEPTION 'vehicle_master_identity_unresolved';END IF;
 IF p_selected_customer IS DISTINCT FROM v_v.customer_id
 THEN RAISE EXCEPTION 'unverified_ownership_transfer_not_permitted';END IF;
 SELECT * INTO v_verified FROM public.policy_intake_ai_verified_owner_resolutions
 WHERE intake_id=p_intake;
 IF v_verified.intake_id IS NOT NULL THEN
  IF v_verified.vehicle_id=p_vehicle AND v_verified.verified_customer_id=p_selected_customer
  AND v_verified.document_id=p_document AND v_verified.extraction_fingerprint=p_fingerprint
  THEN RETURN jsonb_build_object('ok',true,'state','verified_existing_owner','alreadyVerified',true);END IF;
  RAISE EXCEPTION 'immutable_owner_resolution_exists';
 END IF;
 SELECT upper(regexp_replace(coalesce(c.company_name,c.contact_name,''),'[^A-Za-z0-9]','','g'))
 INTO v_current_owner FROM public.customers c WHERE c.id=v_v.customer_id;
 IF p_action='verify_existing_owner'
 AND (v_current_owner IS DISTINCT FROM v_source_insured)
 THEN RAISE EXCEPTION 'insured_does_not_match_registered_vehicle_owner';END IF;
 INSERT INTO public.policy_intake_ai_owner_review_events (
  intake_id,original_document_id,extraction_fingerprint,vehicle_id,
  reviewed_vehicle_owner_id,reviewer_profile_id,action,evidence_reference
 ) VALUES (p_intake,p_document,p_fingerprint,p_vehicle,p_selected_customer,p_actor,
 p_action,p_evidence_reference) RETURNING event_id INTO v_event;
 IF p_action='hold_conflict' THEN
  RETURN jsonb_build_object('ok',true,'state','human_ownership_proof_required',
   'reviewEventId',v_event);
 END IF;
 INSERT INTO public.policy_intake_ai_verified_owner_resolutions(
 intake_id,event_id,vehicle_id,verified_customer_id,document_id,
 extraction_fingerprint,verified_by)
 VALUES(p_intake,v_event,p_vehicle,p_selected_customer,p_document,p_fingerprint,p_actor);
 RETURN jsonb_build_object('ok',true,'state','verified_existing_owner',
 'alreadyVerified',false,'reviewEventId',v_event);
END
$fn$;
REVOKE ALL ON FUNCTION public.agent_a_review_existing_vehicle_owner_v1(uuid,uuid,uuid,text,uuid,uuid,text,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.agent_a_review_existing_vehicle_owner_v1(uuid,uuid,uuid,text,uuid,uuid,text,text)
 TO service_role;

-- Read-only exact-case dossier. Caller must authenticate through the website;
-- service key must NEVER be exposed to the browser.
CREATE FUNCTION public.agent_a_owner_resolution_dossier_v1(
 p_intake uuid,p_actor uuid
) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path TO public,pg_catalog
AS $fn$
DECLARE v_i public.policy_intake_requests%rowtype;
 v_source_name text;v_chassis text;v_vehicles integer;v_v public.vehicles%rowtype;
 v_master_name text;v_q public.policy_intake_ai_processing_queue%rowtype;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'service_role_required';END IF;
 SELECT * INTO v_i FROM public.policy_intake_requests WHERE id=p_intake;
 IF v_i.id IS NULL OR v_i.intake_number NOT IN (
  'PIR-261202-8E1C54','PIR-261127-863F68','PIR-261127-7222F7')
 OR v_i.status<>'in_review' OR v_i.final_policy_id IS NOT NULL
 OR (v_i.assigned_to_profile_id IS NOT NULL AND v_i.assigned_to_profile_id<>p_actor)
 OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND is_active)
 OR public._effective_privileged_rpc_access(p_actor,'review_policy_intakes') NOT IN ('edit','approve')
 THEN RAISE EXCEPTION 'reviewer_dossier_access_denied'; END IF;
 IF v_i.assigned_to_profile_id IS NULL AND NOT EXISTS(
  SELECT 1 FROM public.profiles WHERE id=p_actor AND is_active
   AND role IN ('it_super_user','super_admin'))
 THEN RAISE EXCEPTION 'unassigned_review_requires_it';END IF;
 SELECT * INTO v_q FROM public.policy_intake_ai_processing_queue
 WHERE intake_id=p_intake;
 IF v_q.state<>'verified' OR v_q.checks_passed<>13
 OR v_q.parser_id<>'icici_3005_n8n_native_pdf'
 OR cardinality(v_q.exception_codes)<>0 OR
 NOT EXISTS(SELECT 1 FROM public.policy_intake_documents d
 WHERE d.id=v_q.document_id AND d.intake_id=p_intake AND d.is_current
 AND d.storage_bucket=v_i.storage_bucket AND d.storage_path=v_i.storage_path)
 THEN RAISE EXCEPTION 'dossier_source_not_current_verified';END IF;
 SELECT f->>'value' INTO v_source_name
 FROM jsonb_array_elements(coalesce(v_i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='insured_name' LIMIT 1;
 SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g')) INTO v_chassis
 FROM jsonb_array_elements(coalesce(v_i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='vehicle_chassis_number' LIMIT 1;
 SELECT count(*) INTO v_vehicles FROM public.vehicles v
 WHERE upper(regexp_replace(v.chassis_no,'[^A-Za-z0-9]','','g'))=v_chassis;
 IF v_vehicles<>1 OR v_source_name IS NULL OR v_chassis IS NULL
 THEN RAISE EXCEPTION 'dossier_chassis_or_insured_ambiguous';END IF;
 SELECT * INTO v_v FROM public.vehicles v
 WHERE upper(regexp_replace(v.chassis_no,'[^A-Za-z0-9]','','g'))=v_chassis;
 SELECT coalesce(c.company_name,c.contact_name) INTO v_master_name
 FROM public.customers c WHERE c.id=v_v.customer_id;
 RETURN jsonb_build_object(
  'intakeNumber',v_i.intake_number,
  'sourceInsuredName',v_source_name,
  'sourceChassis',v_chassis,
  'vehicleId',v_v.id,
  'registeredOwnerCustomerId',v_v.customer_id,
  'registeredOwnerName',v_master_name,
  'sourceAndMasterOwnerMatch',
   upper(regexp_replace(v_source_name,'[^A-Za-z0-9]','','g'))=
   upper(regexp_replace(coalesce(v_master_name,''),'[^A-Za-z0-9]','','g')),
  'originalDocumentId',v_q.document_id,
  'originalFingerprint',v_q.extraction_fingerprint);
END $fn$;
REVOKE ALL ON FUNCTION public.agent_a_owner_resolution_dossier_v1(uuid,uuid)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.agent_a_owner_resolution_dossier_v1(uuid,uuid) TO service_role;
