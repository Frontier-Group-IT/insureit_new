-- NEW one-use original-source diagnostic replay for Fire Brigade PIR-261204-4E1BF7 only.
-- Inert on migration: only execute against production deployed commit
-- 123dfd87 or a descendant of PR #5612 (safe 19-check diagnostic logging).
-- Exact currently stored PDF, absence of bookings/drafts and untouched queue.
CREATE TABLE public.policy_intake_uiic_fire_source_diagnostics_recheck_audit (
  intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
  document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
  reason text NOT NULL DEFAULT 'uiic_fire_source_diagnostics_19_check_recheck'
    CHECK(reason='uiic_fire_source_diagnostics_19_check_recheck'),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.policy_intake_uiic_fire_source_diagnostics_recheck_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.policy_intake_uiic_fire_source_diagnostics_recheck_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON TABLE public.policy_intake_uiic_fire_source_diagnostics_recheck_audit TO service_role;
CREATE FUNCTION public.requeue_uiic_fire_original_source_diagnostics_v2()
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER
SET search_path TO 'public','pg_catalog'
AS $body$
DECLARE changed integer;
v_intake uuid:='82f69b20-e171-4288-980b-3527c080b347';
v_document uuid:='31b2067f-746a-4665-8150-3f7041484d10';
BEGIN
 IF current_user NOT IN ('postgres','service_role')
 THEN RAISE EXCEPTION 'uiic_fire_replay_service_role_required'; END IF;
 INSERT INTO public.policy_intake_uiic_fire_source_diagnostics_recheck_audit(intake_id,document_id)
 SELECT i.id,q.document_id
 FROM public.policy_intake_requests i
 JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
 JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
 WHERE i.id=v_intake AND i.intake_number='PIR-261204-4E1BF7'
   AND q.document_id=v_document AND d.is_current=true
   AND d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path
   AND i.processing_lane='automation' AND i.policy_type='motor'
   AND i.status='processing' AND i.ocr_status='pending'
   AND i.final_policy_id IS NULL AND i.matched_customer_id IS NULL
   AND i.assigned_to_profile_id IS NULL
   AND q.state='unsupported'
   AND q.last_error_code='n8n_layout_untrained_uiic_misc_special_package'
   AND q.exception_codes=ARRAY['unsupported_layout']::text[]
   AND q.attempts=1 AND q.parser_id IS NULL AND q.checks_passed=0
   AND q.extraction_fingerprint IS NULL AND q.lease_id IS NULL AND q.leased_until IS NULL
   AND NOT EXISTS (SELECT 1 FROM public.policy_intake_onboarding_drafts x WHERE x.intake_id=i.id)
   AND NOT EXISTS (SELECT 1 FROM public.policy_documents x WHERE x.source_intake_id=i.id)
   AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_auto_booking_attempts x WHERE x.intake_id=i.id)
   AND EXISTS (SELECT 1 FROM public.policy_intake_uiic_fire_source_replay_audit old
      WHERE old.intake_id=i.id AND old.document_id=q.document_id)
   AND NOT EXISTS (SELECT 1 FROM public.policy_intake_uiic_fire_source_diagnostics_recheck_audit x WHERE x.intake_id=i.id);
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION 'uiic_fire_source_diagnostics_recheck_preflight_refused'; END IF;
 UPDATE public.policy_intake_ai_processing_queue q
 SET state='pending',exception_codes=ARRAY[]::text[],field_keys=ARRAY[]::text[],
     last_error_code=NULL,attempts=0,processed_at=NULL,retry_after=now(),updated_at=now()
 WHERE q.intake_id=v_intake AND q.document_id=v_document
   AND q.state='unsupported'
   AND q.last_error_code='n8n_layout_untrained_uiic_misc_special_package'
   AND q.attempts=1 AND q.lease_id IS NULL AND q.leased_until IS NULL;
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION 'uiic_fire_source_diagnostics_recheck_compare_swap_refused'; END IF;
 RETURN true;
END;
$body$;
REVOKE ALL ON FUNCTION public.requeue_uiic_fire_original_source_diagnostics_v2() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.requeue_uiic_fire_original_source_diagnostics_v2() TO service_role;
