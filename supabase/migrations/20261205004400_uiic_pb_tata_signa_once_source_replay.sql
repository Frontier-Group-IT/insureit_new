-- One-use preflight-gated replay for the 2026-12-05 United India Punjab
-- Tata Signa source layout. NEVER apply until BOTH:
-- (1) production portal runs PR #5570 merge commit 9408f54079cce840504c733d708430b9be2f4bc2;
-- (2) n8n publishes vetted version 96346353-4f1e-4c20-aa69-9dc116dbf976.
-- This does NOT authorize a booking, touch drafts or change old booking records.
-- Source-verified PDF test: 18 checks passed; separate canonical worker decides booking.
CREATE TABLE public.policy_intake_ai_uiic_pb_tata_signa_replay_audit (
  intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
  document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
  original_state text NOT NULL CHECK (original_state='exception'),
  original_error_code text NOT NULL
    CHECK (original_error_code='n8n_failed_checks__vehicle_identification_verified__gst_independently_evidenced__gross_net_tax_reconciled__igst_components_printed__stamp_charge_reconciled'),
  original_attempts integer NOT NULL CHECK (original_attempts=1),
  source_policy_number text NOT NULL CHECK (source_policy_number='2009003126P113722520'),
  published_n8n_version text NOT NULL
    CHECK (published_n8n_version='96346353-4f1e-4c20-aa69-9dc116dbf976'),
  required_web_commit text NOT NULL
    CHECK (required_web_commit='9408f54079cce840504c733d708430b9be2f4bc2'),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.policy_intake_ai_uiic_pb_tata_signa_replay_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_uiic_pb_tata_signa_replay_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.policy_intake_ai_uiic_pb_tata_signa_replay_audit TO service_role;
DO $replay$
DECLARE target record; changed integer;
BEGIN
 SELECT
  i.id, i.intake_number, i.status AS intake_status, i.ocr_status,
  i.final_policy_id, i.assigned_to_profile_id, i.matched_customer_id,
  i.storage_bucket AS intake_bucket, i.storage_path AS intake_path,
  q.document_id, q.state AS queue_state, q.exception_codes,
  q.last_error_code, q.attempts, q.parser_id, q.parser_revision,
  q.extraction_fingerprint, q.checks_passed, q.lease_id, q.leased_until,
  d.is_current, d.storage_bucket AS document_bucket, d.storage_path AS document_path
 INTO target
 FROM public.policy_intake_requests i
 JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
 JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
 WHERE i.id='73eaf092-888f-4004-b964-5a3dacbc036d'::uuid
   AND i.intake_number='PIR-261205-0D9A8D'
   AND q.document_id='ec7217ee-6e2a-4581-a792-8f969ee17509'::uuid
 FOR UPDATE OF i,q;
 IF target.id IS NULL THEN
   RAISE EXCEPTION 'uiic_pb_tata_current_source_not_found';
 END IF;
 -- Safe idempotence for an automatically recovered, already-verified intake.
 -- Never turn a successful source result back into pending.
 IF target.final_policy_id IS NOT NULL OR target.intake_status='completed'
   OR target.queue_state IN ('verified','duplicate') THEN RETURN; END IF;
 IF target.intake_status<>'processing' OR target.ocr_status<>'pending'
   OR target.assigned_to_profile_id IS NOT NULL
   OR target.matched_customer_id IS NOT NULL
   OR target.queue_state<>'exception'
   OR target.exception_codes<>ARRAY['extraction_failed']::text[]
   OR target.last_error_code<>'n8n_failed_checks__vehicle_identification_verified__gst_independently_evidenced__gross_net_tax_reconciled__igst_components_printed__stamp_charge_reconciled'
   OR target.attempts<>1 OR target.lease_id IS NOT NULL
   OR target.leased_until IS NOT NULL OR target.parser_id IS NOT NULL
   OR target.checks_passed<>0 OR target.extraction_fingerprint IS NOT NULL
   OR target.parser_revision<>'bridge-v1-insured-product-4e6f99a5d074'
   OR target.is_current IS DISTINCT FROM true
   OR target.document_bucket IS DISTINCT FROM target.intake_bucket
   OR target.document_path IS DISTINCT FROM target.intake_path
   OR EXISTS (SELECT 1 FROM public.policy_intake_onboarding_drafts x WHERE x.intake_id=target.id)
   OR EXISTS (SELECT 1 FROM public.policy_documents x WHERE x.source_intake_id=target.id)
   OR EXISTS (SELECT 1 FROM public.policy_intake_ai_auto_booking_attempts x WHERE x.intake_id=target.id)
   OR EXISTS (SELECT 1 FROM public.policy_intake_ai_uiic_pb_tata_signa_replay_audit x WHERE x.intake_id=target.id)
   OR EXISTS (SELECT 1 FROM public.policies x WHERE x.policy_no_normalized='2009003126P113722520')
   OR EXISTS (SELECT 1 FROM public.policy_intake_ai_duplicate_match_evidence x
     WHERE x.normalized_policy_number='2009003126P113722520')
 THEN
   RAISE EXCEPTION 'uiic_pb_tata_source_drift_replay_refused';
 END IF;
 INSERT INTO public.policy_intake_ai_uiic_pb_tata_signa_replay_audit
   (intake_id,document_id,original_state,original_error_code,original_attempts,
    source_policy_number,published_n8n_version,required_web_commit)
 VALUES (target.id,target.document_id,target.queue_state,target.last_error_code,
   target.attempts,'2009003126P113722520',
   '96346353-4f1e-4c20-aa69-9dc116dbf976',
   '9408f54079cce840504c733d708430b9be2f4bc2');
 UPDATE public.policy_intake_ai_processing_queue q
  SET state='pending',exception_codes=ARRAY[]::text[],field_keys=ARRAY[]::text[],
      parser_id=NULL,checks_passed=0,extraction_fingerprint=NULL,
      last_error_code=NULL,attempts=0,processed_at=NULL,retry_after=now(),
      updated_at=now()
 WHERE q.intake_id=target.id AND q.document_id=target.document_id
   AND q.state='exception' AND q.attempts=1
   AND q.lease_id IS NULL AND q.leased_until IS NULL;
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN
   RAISE EXCEPTION 'uiic_pb_tata_exact_replay_compare_and_swap_failed';
 END IF;
END;
$replay$;
