-- Source-certified SECOND read-only extraction for one current UIIC UK14 LPK PDF.
-- Original first n8n replay verified 18/18, but used a broad vehicle model
-- string that included the adjacent TIPPER/Diesel body column. Local n8n
-- 9deaa8b7-2644-4b6a-899c-eb826b093e3e now prefers the separately labelled
-- TATA MOTORS LTD second vehicle schedule. The old verified fingerprint
-- MUST be preserved before replay; the original terminal booking review
-- remains IMMUTABLE. No booking attempt or saved policy is reset.
CREATE TABLE public.policy_intake_ai_uiic_lpk909_model_reparse_audit (
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 previous_fingerprint text NOT NULL
   CHECK(previous_fingerprint='bafb0774bb1de07fa60b6d06165552bdadf54175fcc8d2604eefaca6e80081ed'),
 previous_queue_state text NOT NULL CHECK(previous_queue_state='exception'),
 previous_queue_exceptions text[] NOT NULL
   CHECK(previous_queue_exceptions=ARRAY['booking_review_required']::text[]),
 previous_queue_failure text NOT NULL CHECK(previous_queue_failure='bulk_conversion_review_required'),
 previous_booking_state text NOT NULL CHECK(previous_booking_state='review_required'),
 previous_booking_failure text NOT NULL CHECK(previous_booking_failure='source_pdf_review'),
 published_n8n_version text NOT NULL
   CHECK(published_n8n_version='9deaa8b7-2644-4b6a-899c-eb826b093e3e'),
 recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.policy_intake_ai_uiic_lpk909_model_reparse_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_uiic_lpk909_model_reparse_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.policy_intake_ai_uiic_lpk909_model_reparse_audit TO service_role;

DO $guard$
DECLARE
 data record; changed integer;
BEGIN
 SELECT i.id,i.intake_number,i.status AS intake_status,i.ocr_status,
   i.final_policy_id,i.assigned_to_profile_id,i.matched_customer_id,
   i.storage_bucket,i.storage_path,q.document_id,q.state,q.exception_codes,
   q.last_error_code,q.extraction_fingerprint,q.parser_id,q.checks_passed,
   q.attempts,q.lease_id,q.leased_until,q.parser_revision,
   d.is_current,d.storage_bucket AS document_bucket,d.storage_path AS document_path,
   original.state AS original_booking_state,original.failure_code AS original_booking_failure,
   original.document_id AS original_document_id,
   original.extraction_fingerprint AS original_fingerprint,
   original.policy_id AS original_policy_id,original.finished_at AS original_finished,
   earlier.action AS earlier_action,earlier.document_id AS earlier_document
 INTO data
 FROM public.policy_intake_requests i
 JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
 JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
 JOIN public.policy_intake_ai_auto_booking_attempts original ON original.intake_id=i.id
 JOIN public.policy_intake_ai_uiic_lpk909_source_replay_audit earlier ON earlier.intake_id=i.id
 WHERE i.id='43c8ded8-6f79-4f4d-a496-b1b0d908987b'::uuid
  AND i.intake_number='PIR-261204-37BCA2'
  AND q.document_id='23fc727d-cc0f-4ce1-8e10-2aa346fda0f2'::uuid
 FOR UPDATE OF i,q;
 IF data.id IS NULL
  OR data.intake_status<>'processing' OR data.ocr_status<>'pending'
  OR data.final_policy_id IS NOT NULL OR data.assigned_to_profile_id IS NOT NULL
  OR data.matched_customer_id IS NOT NULL
  OR data.state<>'exception'
  OR data.exception_codes<>ARRAY['booking_review_required']::text[]
  OR data.last_error_code<>'bulk_conversion_review_required'
  OR data.parser_id<>'united_india_gcv_native_pdf'
  OR data.checks_passed<>18 OR data.attempts<>1
  OR data.parser_revision<>'bridge-v1-insured-product-4e6f99a5d074'
  OR data.extraction_fingerprint<>'bafb0774bb1de07fa60b6d06165552bdadf54175fcc8d2604eefaca6e80081ed'
  OR data.lease_id IS NOT NULL OR data.leased_until IS NOT NULL
  OR data.is_current IS DISTINCT FROM true
  OR data.storage_bucket IS DISTINCT FROM data.document_bucket
  OR data.storage_path IS DISTINCT FROM data.document_path
  OR data.original_booking_state<>'review_required'
  OR data.original_booking_failure<>'source_pdf_review'
  OR data.original_document_id<>data.document_id
  OR data.original_fingerprint<>data.extraction_fingerprint
  OR data.original_policy_id IS NOT NULL OR data.original_finished IS NULL
  OR data.earlier_action<>'parser_retry' OR data.earlier_document<>data.document_id
  OR EXISTS(SELECT 1 FROM public.policy_intake_ai_uiic_lpk909_model_reparse_audit a WHERE a.intake_id=data.id)
  OR EXISTS(SELECT 1 FROM public.policy_intake_onboarding_drafts dr WHERE dr.intake_id=data.id)
  OR EXISTS(SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=data.id)
  OR EXISTS(SELECT 1 FROM public.policies p WHERE p.policy_no_normalized='2230003126P113797727')
  OR NOT EXISTS(
    SELECT 1 FROM public.policy_intake_ai_duplicate_match_evidence e
    JOIN public.policy_intake_requests later ON later.id=e.intake_id
    JOIN public.policy_intake_ai_processing_queue q2 ON q2.intake_id=later.id
    WHERE e.matched_intake_id=data.id
      AND e.match_kind='earlier_intake'
      AND e.normalized_policy_number='2230003126P113797727'
      AND later.intake_number='PIR-261204-8E819D'
      AND q2.state='duplicate' AND q2.exception_codes @> ARRAY['duplicate_policy']::text[]
  )
 THEN RAISE EXCEPTION 'uiic_lpk909_model_reparse_source_drift'; END IF;
 INSERT INTO public.policy_intake_ai_uiic_lpk909_model_reparse_audit
  (intake_id,document_id,previous_fingerprint,previous_queue_state,
   previous_queue_exceptions,previous_queue_failure,previous_booking_state,
   previous_booking_failure,published_n8n_version)
 VALUES
  (data.id,data.document_id,data.extraction_fingerprint,data.state,
   data.exception_codes,data.last_error_code,data.original_booking_state,
   data.original_booking_failure,'9deaa8b7-2644-4b6a-899c-eb826b093e3e');
 UPDATE public.policy_intake_ai_processing_queue q SET
  state='pending',exception_codes=ARRAY[]::text[],field_keys=ARRAY[]::text[],
  parser_id=NULL,checks_passed=0,extraction_fingerprint=NULL,
  last_error_code=NULL,processed_at=NULL,attempts=0,retry_after=now(),
  updated_at=now()
 WHERE q.intake_id=data.id AND q.document_id=data.document_id
  AND q.state='exception' AND q.exception_codes=ARRAY['booking_review_required']::text[]
  AND q.last_error_code='bulk_conversion_review_required'
  AND q.extraction_fingerprint=data.extraction_fingerprint
  AND q.lease_id IS NULL AND q.leased_until IS NULL;
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION 'uiic_lpk909_model_reparse_atomic_refused'; END IF;
END;$guard$;
