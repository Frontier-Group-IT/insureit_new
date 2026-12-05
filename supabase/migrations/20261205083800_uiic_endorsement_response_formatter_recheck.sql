-- Install a NEW one-use recheck after n8n response formatter repair; migration is inert.
-- Does not requeue anything during migration/deployment.
-- Invocation is permitted AFTER portal has the seven-proof bridge validator
-- and published n8n workflow activeVersionId = 06b5ce57-d752-49f2-937a-38ab06f5107f.
-- Previous bridge audit must exist for same current document. No new policy writes.
-- Never book an endorsement as a new policy.
CREATE TABLE public.policy_intake_uiic_endorsement_response_recheck_audit (
 intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 reason text NOT NULL DEFAULT 'uiic_endorsement_formatter_identity_recovery'
   CHECK(reason='uiic_endorsement_formatter_identity_recovery'),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.policy_intake_uiic_endorsement_response_recheck_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_uiic_endorsement_response_recheck_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.policy_intake_uiic_endorsement_response_recheck_audit TO service_role;

CREATE FUNCTION public.requeue_uiic_misc_address_endorsement_v2()
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public','pg_catalog'
AS $recheck$
DECLARE changed integer;
 v_intake uuid:='dd93cfa0-f34c-4548-81db-2a96639f3089';
 v_document uuid:='6acb5076-7f1c-4df3-8155-2c86721e6411';
BEGIN
 IF current_user NOT IN ('postgres','service_role') THEN
  RAISE EXCEPTION 'uiic_address_endorsement_service_role_required';
 END IF;
 INSERT INTO public.policy_intake_uiic_endorsement_response_recheck_audit
   (intake_id,document_id)
 SELECT i.id,q.document_id
 FROM public.policy_intake_requests i
 JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
 JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
 JOIN public.policy_intake_dec4_source_diagnostic_replays dec4 ON dec4.intake_id=i.id
 JOIN public.policy_intake_uiic_address_endorsement_recheck_audit prior ON prior.intake_id=i.id
 JOIN public.policy_intake_uiic_endorsement_bridge_recheck_audit bridge ON bridge.intake_id=i.id
 WHERE i.id=v_intake AND i.intake_number='PIR-261204-7683C5'
   AND q.document_id=v_document AND prior.document_id=v_document AND bridge.document_id=v_document
   AND dec4.document_id=v_document
   AND dec4.reason='uiic_address_endorsement_original_classification'
   AND i.processing_lane='automation' AND i.policy_type='motor'
   AND i.status='processing' AND i.ocr_status='pending'
   AND i.assigned_to_profile_id IS NULL
   AND i.matched_customer_id IS NULL AND i.final_policy_id IS NULL
   AND d.is_current=true AND d.storage_bucket=i.storage_bucket
   AND d.storage_path=i.storage_path
   AND q.state='unsupported'
   AND q.last_error_code='n8n_untrained_layout'
   AND q.exception_codes=ARRAY['unsupported_layout']::text[]
   AND q.parser_id IS NULL AND q.checks_passed=0
   AND q.extraction_fingerprint IS NULL
   AND q.attempts=1 AND q.lease_id IS NULL AND q.leased_until IS NULL
   AND NOT EXISTS (SELECT 1 FROM public.policy_intake_onboarding_drafts x WHERE x.intake_id=i.id)
   AND NOT EXISTS (SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=i.id)
   AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_auto_booking_attempts a WHERE a.intake_id=i.id)
   AND NOT EXISTS (SELECT 1 FROM public.policy_intake_uiic_endorsement_response_recheck_audit a WHERE a.intake_id=i.id);
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION 'uiic_address_formatter_recheck_source_preflight_refused'; END IF;
 UPDATE public.policy_intake_ai_processing_queue q
 SET state='pending',exception_codes=ARRAY[]::text[],field_keys=ARRAY[]::text[],
     last_error_code=NULL,attempts=0,processed_at=NULL,retry_after=now(),updated_at=now()
 WHERE q.intake_id=v_intake AND q.document_id=v_document
   AND q.state='unsupported' AND q.last_error_code='n8n_untrained_layout'
   AND q.attempts=1 AND q.lease_id IS NULL AND q.leased_until IS NULL;
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION 'uiic_address_formatter_recheck_compare_swap_refused'; END IF;
 RETURN true;
END;
$recheck$;
REVOKE ALL ON FUNCTION public.requeue_uiic_misc_address_endorsement_v2()
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.requeue_uiic_misc_address_endorsement_v2() TO service_role;
