-- One controlled, evidence-audited original-PDF replay for UK14 United India
-- GCV LPK 909 EX, based on local n8n executions 4433 (earlier) and 4432
-- (later): both print the SAME policy number and MAT chassis. The original
-- 18 checks passed; supplemental checks failed only because the parser did
-- not recognize the separately printed "TATA MOTORS LTD" vehicle row and
-- "PA to Paid driver 60.00" in printed TP additions. The repaired n8n parser
-- was published as version f60d9e41-eaeb-47db-9563-9e07bb57a504.
-- No booking attempt exists. No OCR/draft/registered policy is overwritten.
-- The later intake is not retried: it is explicitly marked a duplicate with
-- retained first-intake provenance. Fail entire transaction upon drift.
CREATE TABLE public.policy_intake_ai_uiic_lpk909_source_replay_audit (
  intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
  document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
  action text NOT NULL CHECK(action IN ('parser_retry','duplicate_of_earlier_intake')),
  original_state text NOT NULL CHECK(original_state='exception'),
  original_exception_codes text[] NOT NULL,
  original_failure_code text NOT NULL CHECK(original_failure_code='n8n_nontata_verification_failed'),
  original_parser_revision text NOT NULL,
  original_attempts integer NOT NULL CHECK(original_attempts=1),
  normalized_policy_number text NOT NULL CHECK(normalized_policy_number='2230003126P113797727'),
  n8n_execution_id text NOT NULL CHECK(n8n_execution_id IN ('4432','4433')),
  published_workflow_version text NOT NULL
    CHECK(published_workflow_version='f60d9e41-eaeb-47db-9563-9e07bb57a504'),
  source_match_reason text NOT NULL DEFAULT 'source_pdf_same_policy_and_chassis'
    CHECK(source_match_reason='source_pdf_same_policy_and_chassis'),
  recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.policy_intake_ai_uiic_lpk909_source_replay_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_uiic_lpk909_source_replay_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.policy_intake_ai_uiic_lpk909_source_replay_audit TO service_role;

DO $exact_source$
DECLARE
  earlier record;
  later record;
  changed integer;
BEGIN
  SELECT i.*,q.state AS q_state,q.exception_codes,q.last_error_code,
         q.parser_revision,q.attempts,q.document_id,q.lease_id,q.leased_until,
         d.is_current,d.storage_bucket AS document_bucket,d.storage_path AS document_path
  INTO earlier FROM public.policy_intake_requests i
  JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
  JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
  WHERE i.id='43c8ded8-6f79-4f4d-a496-b1b0d908987b'::uuid
    AND i.intake_number='PIR-261204-37BCA2'
    AND q.document_id='23fc727d-cc0f-4ce1-8e10-2aa346fda0f2'::uuid
  FOR UPDATE OF i,q;
  SELECT i.*,q.state AS q_state,q.exception_codes,q.last_error_code,
         q.parser_revision,q.attempts,q.document_id,q.lease_id,q.leased_until,
         d.is_current,d.storage_bucket AS document_bucket,d.storage_path AS document_path
  INTO later FROM public.policy_intake_requests i
  JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
  JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
  WHERE i.id='d6a3d2e4-58ed-4664-9e6a-1b18ee5d6693'::uuid
    AND i.intake_number='PIR-261204-8E819D'
    AND q.document_id='70c4ecd5-9e52-40dd-b896-8455e7fa2b1e'::uuid
  FOR UPDATE OF i,q;
  IF earlier.id IS NULL OR later.id IS NULL
    OR earlier.created_at >= later.created_at
    OR earlier.processing_lane<>'automation' OR later.processing_lane<>'automation'
    OR earlier.policy_type<>'motor' OR later.policy_type<>'motor'
    OR earlier.status<>'processing' OR later.status<>'processing'
    OR earlier.ocr_status<>'pending' OR later.ocr_status<>'pending'
    OR earlier.final_policy_id IS NOT NULL OR later.final_policy_id IS NOT NULL
    OR earlier.assigned_to_profile_id IS NOT NULL OR later.assigned_to_profile_id IS NOT NULL
    OR earlier.is_current IS DISTINCT FROM true OR later.is_current IS DISTINCT FROM true
    OR earlier.document_bucket IS DISTINCT FROM earlier.storage_bucket
    OR later.document_bucket IS DISTINCT FROM later.storage_bucket
    OR earlier.document_path IS DISTINCT FROM earlier.storage_path
    OR later.document_path IS DISTINCT FROM later.storage_path
    OR earlier.q_state<>'exception' OR later.q_state<>'exception'
    OR earlier.exception_codes<>ARRAY['extraction_failed']::text[]
    OR later.exception_codes<>ARRAY['extraction_failed']::text[]
    OR earlier.last_error_code<>'n8n_nontata_verification_failed'
    OR later.last_error_code<>'n8n_nontata_verification_failed'
    OR earlier.attempts<>1 OR later.attempts<>1
    OR earlier.parser_revision<>'bridge-v1-insured-product-4e6f99a5d074'
    OR later.parser_revision<>'bridge-v1-insured-product-4e6f99a5d074'
    OR earlier.lease_id IS NOT NULL OR later.lease_id IS NOT NULL
    OR earlier.leased_until IS NOT NULL OR later.leased_until IS NOT NULL
    OR coalesce(jsonb_array_length(earlier.ocr_fields),0)<>0
    OR coalesce(jsonb_array_length(later.ocr_fields),0)<>0
    OR EXISTS (SELECT 1 FROM public.policy_intake_onboarding_drafts d
       WHERE d.intake_id IN (earlier.id,later.id))
    OR EXISTS (SELECT 1 FROM public.policy_documents pd
       WHERE pd.source_intake_id IN (earlier.id,later.id))
    OR EXISTS (SELECT 1 FROM public.policy_intake_ai_auto_booking_attempts a
       WHERE a.intake_id IN (earlier.id,later.id))
    OR EXISTS (SELECT 1 FROM public.policy_intake_ai_duplicate_match_evidence e
       WHERE e.intake_id IN (earlier.id,later.id))
    OR EXISTS (SELECT 1 FROM public.policy_intake_ai_uiic_lpk909_source_replay_audit a
       WHERE a.intake_id IN (earlier.id,later.id))
    OR EXISTS (SELECT 1 FROM public.policies p
       WHERE p.policy_no_normalized='2230003126P113797727')
  THEN RAISE EXCEPTION 'uiic_lpk909_source_replay_preflight_refused'; END IF;

  INSERT INTO public.policy_intake_ai_uiic_lpk909_source_replay_audit
   (intake_id,document_id,action,original_state,original_exception_codes,
    original_failure_code,original_parser_revision,original_attempts,
    normalized_policy_number,n8n_execution_id,published_workflow_version)
  VALUES
   (earlier.id,earlier.document_id,'parser_retry',earlier.q_state,
    earlier.exception_codes,earlier.last_error_code,earlier.parser_revision,
    earlier.attempts,'2230003126P113797727','4433',
    'f60d9e41-eaeb-47db-9563-9e07bb57a504'),
   (later.id,later.document_id,'duplicate_of_earlier_intake',later.q_state,
    later.exception_codes,later.last_error_code,later.parser_revision,
    later.attempts,'2230003126P113797727','4432',
    'f60d9e41-eaeb-47db-9563-9e07bb57a504');

  -- Evidence is independently read from both original PDFs, not inferred
  -- from the filename, shared mobile or missing legacy OCR.
  UPDATE public.policy_intake_ai_processing_queue q
    SET state='duplicate',exception_codes=ARRAY['duplicate_policy']::text[],
        field_keys=ARRAY[]::text[],parser_id=NULL,checks_passed=0,
        extraction_fingerprint=NULL,last_error_code=NULL,
        processed_at=now(),retry_after=now()+INTERVAL '1 day',updated_at=now()
  WHERE q.intake_id=later.id AND q.document_id=later.document_id
    AND q.state='exception' AND q.exception_codes=ARRAY['extraction_failed']::text[]
    AND q.last_error_code='n8n_nontata_verification_failed' AND q.attempts=1
    AND q.lease_id IS NULL AND q.leased_until IS NULL;
  GET DIAGNOSTICS changed=ROW_COUNT;
  IF changed<>1 THEN RAISE EXCEPTION 'uiic_lpk909_later_duplicate_write_refused'; END IF;

  INSERT INTO public.policy_intake_ai_duplicate_match_evidence
    (intake_id,document_id,normalized_policy_number,match_kind,matched_intake_id)
  VALUES (later.id,later.document_id,'2230003126P113797727','earlier_intake',earlier.id);

  -- Only the earlier current-source original may return to n8n. This
  -- resets ONE EXTRACTOR attempt (not a booking attempt). Audit stores the
  -- prior error, and any failing parser remains review-only.
  UPDATE public.policy_intake_ai_processing_queue q
    SET state='pending',exception_codes=ARRAY[]::text[],field_keys=ARRAY[]::text[],
        parser_id=NULL,checks_passed=0,extraction_fingerprint=NULL,
        attempts=0,last_error_code=NULL,processed_at=NULL,
        retry_after=now(),updated_at=now()
  WHERE q.intake_id=earlier.id AND q.document_id=earlier.document_id
    AND q.state='exception' AND q.exception_codes=ARRAY['extraction_failed']::text[]
    AND q.last_error_code='n8n_nontata_verification_failed' AND q.attempts=1
    AND q.lease_id IS NULL AND q.leased_until IS NULL;
  GET DIAGNOSTICS changed=ROW_COUNT;
  IF changed<>1 THEN RAISE EXCEPTION 'uiic_lpk909_first_replay_write_refused'; END IF;
END;
$exact_source$;
