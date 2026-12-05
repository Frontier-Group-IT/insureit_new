-- EXACT one-case retry after the first published UIIC UK14 source model
-- patch accidentally included literal backslash-n in a JS conditional.
-- Source execution 4450 stopped at "United India GCV Parser" with SyntaxError.
-- Corrected node has been V8 syntax-compiled and PUBLISHED in local n8n
-- version 7f56a911-6386-4041-9826-6e4d0191fc3e.
-- Previous source replay audit, booking audit and later duplicate untouched.
CREATE TABLE public.policy_intake_ai_uiic_lpk909_syntax_retry_audit (
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 previous_state text NOT NULL CHECK(previous_state='failed'),
 previous_error_code text NOT NULL CHECK(previous_error_code='n8n_unavailable'),
 previous_exception_codes text[] NOT NULL
  CHECK(previous_exception_codes=ARRAY['extraction_failed']::text[]),
 previous_attempts integer NOT NULL CHECK(previous_attempts=1),
 original_booking_state text NOT NULL CHECK(original_booking_state='review_required'),
 original_booking_failure text NOT NULL CHECK(original_booking_failure='source_pdf_review'),
 published_n8n_version text NOT NULL
  CHECK(published_n8n_version='7f56a911-6386-4041-9826-6e4d0191fc3e'),
 corrected_failure_execution text NOT NULL CHECK(corrected_failure_execution='4450'),
 recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.policy_intake_ai_uiic_lpk909_syntax_retry_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_uiic_lpk909_syntax_retry_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.policy_intake_ai_uiic_lpk909_syntax_retry_audit TO service_role;
DO $exact$
DECLARE state_row record;changed integer;
BEGIN
 -- The corrected active n8n parser recovered automatically after the
 -- original syntax failure: queue verified 18/18 with a new current-PDF
 -- extraction fingerprint at 2026-12-04T19:03:05Z. The backup one-time
 -- syntax retry is now REDUNDANT. Preserve the successful verified result
 -- rather than allowing a later db push to reset it to Pending.
 IF EXISTS (
   SELECT 1 FROM public.policy_intake_requests i
   JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
   JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
   JOIN public.policy_intake_ai_auto_booking_attempts a ON a.intake_id=i.id
   WHERE i.id='43c8ded8-6f79-4f4d-a496-b1b0d908987b'::uuid
     AND i.intake_number='PIR-261204-37BCA2'
     AND i.status='processing' AND i.final_policy_id IS NULL
     AND q.document_id='23fc727d-cc0f-4ce1-8e10-2aa346fda0f2'::uuid
     AND d.is_current=true AND d.storage_bucket=i.storage_bucket
     AND d.storage_path=i.storage_path
     AND q.state='verified' AND q.exception_codes=ARRAY[]::text[]
     AND q.parser_id='united_india_gcv_native_pdf'
     AND q.checks_passed=18 AND q.lease_id IS NULL AND q.leased_until IS NULL
     AND q.extraction_fingerprint='0510215116a99ab2ca9fa6144e3884c4e805df27e533b8dab973dcaae97a7a2a'
     AND a.state='review_required' AND a.failure_code='source_pdf_review'
     AND a.document_id=q.document_id AND a.policy_id IS NULL
     AND a.extraction_fingerprint='bafb0774bb1de07fa60b6d06165552bdadf54175fcc8d2604eefaca6e80081ed'
     AND NOT EXISTS(SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=i.id)
 ) THEN
   RETURN;
 END IF;
 SELECT i.id,i.intake_number,i.status AS intake_status,i.ocr_status,i.final_policy_id,
   i.assigned_to_profile_id,i.matched_customer_id,i.storage_bucket,i.storage_path,
   q.document_id,q.state AS queue_state,q.last_error_code,q.exception_codes,
   q.attempts,q.lease_id,q.leased_until,q.parser_id,q.checks_passed,
   q.extraction_fingerprint,q.parser_revision,d.is_current,
   d.storage_bucket AS document_bucket,d.storage_path AS document_path,
   a.state AS old_booking_state,a.failure_code AS old_booking_failure,
   a.document_id AS old_booking_document,a.policy_id AS old_booking_policy,
   a.finished_at AS old_booking_finished,
   model.document_id AS model_document,
   source.document_id AS original_replay_document
 INTO state_row FROM public.policy_intake_requests i
 JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
 JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
 JOIN public.policy_intake_ai_auto_booking_attempts a ON a.intake_id=i.id
 JOIN public.policy_intake_ai_uiic_lpk909_model_reparse_audit model ON model.intake_id=i.id
 JOIN public.policy_intake_ai_uiic_lpk909_source_replay_audit source ON source.intake_id=i.id
 WHERE i.id='43c8ded8-6f79-4f4d-a496-b1b0d908987b'::uuid
  AND i.intake_number='PIR-261204-37BCA2'
  AND q.document_id='23fc727d-cc0f-4ce1-8e10-2aa346fda0f2'::uuid
 FOR UPDATE OF i,q;
 IF state_row.id IS NULL
  OR state_row.intake_status<>'processing' OR state_row.ocr_status<>'pending'
  OR state_row.final_policy_id IS NOT NULL
  OR state_row.assigned_to_profile_id IS NOT NULL
  OR state_row.matched_customer_id IS NOT NULL
  OR state_row.queue_state<>'failed'
  OR state_row.last_error_code<>'n8n_unavailable'
  OR state_row.exception_codes<>ARRAY['extraction_failed']::text[]
  OR state_row.attempts<>1
  OR state_row.lease_id IS NOT NULL OR state_row.leased_until IS NOT NULL
  OR state_row.parser_id IS NOT NULL OR state_row.checks_passed<>0
  OR state_row.extraction_fingerprint IS NOT NULL
  OR state_row.parser_revision<>'bridge-v1-insured-product-4e6f99a5d074'
  OR state_row.is_current IS DISTINCT FROM true
  OR state_row.document_bucket IS DISTINCT FROM state_row.storage_bucket
  OR state_row.document_path IS DISTINCT FROM state_row.storage_path
  OR state_row.old_booking_state<>'review_required'
  OR state_row.old_booking_failure<>'source_pdf_review'
  OR state_row.old_booking_document<>state_row.document_id
  OR state_row.old_booking_policy IS NOT NULL
  OR state_row.old_booking_finished IS NULL
  OR state_row.model_document<>state_row.document_id
  OR state_row.original_replay_document<>state_row.document_id
  OR EXISTS (SELECT 1 FROM public.policy_intake_ai_uiic_lpk909_syntax_retry_audit x
    WHERE x.intake_id=state_row.id)
  OR EXISTS (SELECT 1 FROM public.policy_intake_onboarding_drafts x
    WHERE x.intake_id=state_row.id)
  OR EXISTS (SELECT 1 FROM public.policy_documents x WHERE x.source_intake_id=state_row.id)
  OR EXISTS (SELECT 1 FROM public.policies p
    WHERE p.policy_no_normalized='2230003126P113797727')
  OR NOT EXISTS(
    SELECT 1 FROM public.policy_intake_ai_duplicate_match_evidence e
    JOIN public.policy_intake_requests later ON later.id=e.intake_id
    JOIN public.policy_intake_ai_processing_queue sibling ON sibling.intake_id=later.id
    WHERE e.matched_intake_id=state_row.id
      AND e.normalized_policy_number='2230003126P113797727'
      AND e.match_kind='earlier_intake'
      AND later.intake_number='PIR-261204-8E819D'
      AND sibling.state='duplicate'
      AND sibling.exception_codes @> ARRAY['duplicate_policy']::text[]
  )
 THEN RAISE EXCEPTION 'uiic_lpk909_syntax_retry_source_drift'; END IF;
 INSERT INTO public.policy_intake_ai_uiic_lpk909_syntax_retry_audit
  (intake_id,document_id,previous_state,previous_error_code,previous_exception_codes,
    previous_attempts,original_booking_state,original_booking_failure,
    published_n8n_version,corrected_failure_execution)
 VALUES
  (state_row.id,state_row.document_id,state_row.queue_state,
   state_row.last_error_code,state_row.exception_codes,state_row.attempts,
   state_row.old_booking_state,state_row.old_booking_failure,
   '7f56a911-6386-4041-9826-6e4d0191fc3e','4450');
 UPDATE public.policy_intake_ai_processing_queue q
  SET state='pending',exception_codes=ARRAY[]::text[],field_keys=ARRAY[]::text[],
      parser_id=NULL,checks_passed=0,extraction_fingerprint=NULL,
      attempts=0,last_error_code=NULL,processed_at=NULL,retry_after=now(),updated_at=now()
 WHERE q.intake_id=state_row.id AND q.document_id=state_row.document_id
  AND q.state='failed' AND q.exception_codes=ARRAY['extraction_failed']::text[]
  AND q.last_error_code='n8n_unavailable'
  AND q.lease_id IS NULL AND q.leased_until IS NULL;
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION 'uiic_lpk909_syntax_retry_compare_and_swap_failed'; END IF;
END;
$exact$;
