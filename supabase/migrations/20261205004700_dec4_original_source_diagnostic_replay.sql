-- Re-evaluate five DEC-04 original PDFs exactly once using source-specific
-- validation implemented after their old generic n8n_review_required errors.
-- The new classifier holds UIIC endorsements and special-type vehicles,
-- and the Tata AIG result retains its 18-check chassis identity gate.
-- This only requeues extraction. It does not book, create a draft, or fake data.
CREATE TABLE public.policy_intake_dec4_source_diagnostic_replays (
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 intake_number text NOT NULL UNIQUE,
 expected_error text NOT NULL CHECK(expected_error='n8n_review_required'),
 expected_attempts integer NOT NULL CHECK(expected_attempts=1),
 reason text NOT NULL CHECK(reason IN (
  'tata_aig_original_chassis_source_check',
  'uiic_misc_special_original_product_classification',
  'uiic_address_endorsement_original_classification'
 )),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.policy_intake_dec4_source_diagnostic_replays ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_dec4_source_diagnostic_replays FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.policy_intake_dec4_source_diagnostic_replays TO service_role;
DO $replay$
DECLARE entry record; count_changed integer;
BEGIN
 FOR entry IN
   SELECT * FROM (VALUES
     ('PIR-261204-61D65B','8f6b933b-fda6-4676-86c5-cd3e28fa7388','fdacc909-09b2-4a93-b7cd-5d6f1d94ae09','tata_aig_original_chassis_source_check'),
     ('PIR-261204-E4B221','dcc0bac3-6223-4e44-8fc4-9390ef0aca84','7b308c4b-8ae4-43e0-9021-02319e2c7463','tata_aig_original_chassis_source_check'),
     ('PIR-261204-4E1BF7','82f69b20-e171-4288-980b-3527c080b347','31b2067f-746a-4665-8150-3f7041484d10','uiic_misc_special_original_product_classification'),
     ('PIR-261204-9B7577','04f927c6-d5ca-484a-8216-22c26e59d15f','eda6244e-8f42-4869-bf59-71be25201b1a','uiic_misc_special_original_product_classification'),
     ('PIR-261204-7683C5','dd93cfa0-f34c-4548-81db-2a96639f3089','6acb5076-7f1c-4df3-8155-2c86721e6411','uiic_address_endorsement_original_classification')
   ) AS expected(intake_number,intake_id,document_id,reason)
 LOOP
   -- Any externally modified intake, draft, selected document or booking
   -- ledger blocks the ENTIRE migration and rolls back all five changes.
   INSERT INTO public.policy_intake_dec4_source_diagnostic_replays
     (intake_id,document_id,intake_number,expected_error,expected_attempts,reason)
   SELECT i.id,q.document_id,i.intake_number,q.last_error_code,q.attempts,entry.reason
   FROM public.policy_intake_requests i
   JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
   JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
   WHERE i.id=entry.intake_id::uuid AND i.intake_number=entry.intake_number
     AND q.document_id=entry.document_id::uuid
     AND i.processing_lane='automation' AND i.policy_type='motor'
     AND i.status='processing' AND i.ocr_status='pending'
     AND i.final_policy_id IS NULL AND i.assigned_to_profile_id IS NULL
     AND i.matched_customer_id IS NULL AND d.is_current=true
     AND d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path
     AND q.state='exception' AND q.last_error_code='n8n_review_required'
     AND q.exception_codes=ARRAY['extraction_failed']::text[]
     AND q.attempts=1
     AND q.parser_revision='bridge-v1-insured-product-4e6f99a5d074'
     AND q.parser_id IS NULL AND q.checks_passed=0
     AND q.extraction_fingerprint IS NULL
     AND q.lease_id IS NULL AND q.leased_until IS NULL
     AND NOT EXISTS(SELECT 1 FROM public.policy_intake_onboarding_drafts dr WHERE dr.intake_id=i.id)
     AND NOT EXISTS(SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=i.id)
     AND NOT EXISTS(SELECT 1 FROM public.policy_intake_ai_auto_booking_attempts a WHERE a.intake_id=i.id)
     AND NOT EXISTS(SELECT 1 FROM public.policy_intake_dec4_source_diagnostic_replays a WHERE a.intake_id=i.id);
   GET DIAGNOSTICS count_changed=ROW_COUNT;
   IF count_changed<>1 THEN
     RAISE EXCEPTION 'dec4_original_source_replay_preflight_refused: %',entry.intake_number;
   END IF;
   UPDATE public.policy_intake_ai_processing_queue q
   SET state='pending',exception_codes=ARRAY[]::text[],field_keys=ARRAY[]::text[],
       parser_id=NULL,checks_passed=0,extraction_fingerprint=NULL,
       last_error_code=NULL,attempts=0,processed_at=NULL,retry_after=now(),
       updated_at=now()
   WHERE q.intake_id=entry.intake_id::uuid AND q.document_id=entry.document_id::uuid
     AND q.state='exception' AND q.last_error_code='n8n_review_required'
     AND q.attempts=1 AND q.lease_id IS NULL AND q.leased_until IS NULL;
   GET DIAGNOSTICS count_changed=ROW_COUNT;
   IF count_changed<>1 THEN
     RAISE EXCEPTION 'dec4_original_source_replay_compare_swap_refused: %',entry.intake_number;
   END IF;
 END LOOP;
END;
$replay$;
