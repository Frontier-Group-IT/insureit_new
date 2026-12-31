-- INSUREIT: reconcile terminal AI review holds for audited manual endorsements.
-- Preserve every original booking ledger, endorsement guard, and financial check.
CREATE OR REPLACE FUNCTION public.endorsement_ai_intake_safe_for_manual_v1(p_intake_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO '' AS $safe$
  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM public.policy_intake_ai_auto_booking_attempts a
      WHERE a.intake_id=p_intake_id
    ) THEN NOT EXISTS (
      SELECT 1 FROM public.policy_intake_ai_processing_queue q
      WHERE q.intake_id=p_intake_id
      AND q.state NOT IN ('duplicate','exception','unsupported','failed')
    )
    ELSE EXISTS (
      SELECT 1 FROM public.policy_intake_requests i
      JOIN public.policy_intake_ai_auto_booking_attempts a ON a.intake_id=i.id
      JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
      JOIN public.policy_intake_documents d ON d.intake_id=i.id AND d.is_current=true
      WHERE i.id=p_intake_id
        AND i.processing_lane='manual'
        AND i.final_policy_id IS NULL
        AND i.status IN ('processing','ready_for_review','in_review','needs_attention')
        AND a.state='review_required'
        AND a.finished_at IS NOT NULL
        AND a.policy_id IS NULL
        AND NULLIF(a.failure_code,'') IS NOT NULL
        AND a.document_id=d.id
        AND q.document_id=d.id
        AND q.extraction_fingerprint IS NOT DISTINCT FROM a.extraction_fingerprint
        AND q.state='verified'
        AND q.lease_id IS NULL
        AND (q.leased_until IS NULL OR q.leased_until<=now())
        AND cardinality(q.exception_codes)=0
        AND i.storage_bucket=d.storage_bucket AND i.storage_path=d.storage_path
        AND EXISTS (
          SELECT 1 FROM public.audit_logs l
          WHERE l.record_id=i.id
            AND l.action='policy_intake_lane_transferred'
            AND l.old_data->>'processing_lane'='automation'
            AND l.new_data->>'processing_lane'='manual'
            AND l.old_data->>'auto_booking_state'='review_required'
            AND l.created_at>=a.finished_at
        )
        AND NOT EXISTS (SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=i.id)
        AND NOT EXISTS (SELECT 1 FROM public.policy_endorsements pe WHERE pe.intake_id=i.id)
        AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_auto_booking_recovery_attempts x WHERE x.intake_id=i.id)
        AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_stranded_claim_recovery x WHERE x.intake_id=i.id)
        AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_canonical_recovery_attempts x WHERE x.intake_id=i.id)
        AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_icici_recovery_attempts x WHERE x.intake_id=i.id)
        AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_reconciled_recovery_attempts x WHERE x.intake_id=i.id)
        AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_uiic_tractor_recovery_attempts x WHERE x.intake_id=i.id)
        AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_icici_uncertain_recovery_attempts x WHERE x.intake_id=i.id)
        AND NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_digit_20261126_recovery_attempts x WHERE x.intake_id=i.id)
    )
  END;
$safe$;
REVOKE ALL ON FUNCTION public.endorsement_ai_intake_safe_for_manual_v1(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.endorsement_ai_intake_safe_for_manual_v1(uuid) TO service_role;

DO $patch$
DECLARE
  definition text;
  old_guard text := $old$
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;$old$;
  new_guard text := $new$
 if not public.endorsement_ai_intake_safe_for_manual_v1(i.id) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;$new$;
  old_manual text := $oldmanual$and not exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 and not exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed'))$oldmanual$;
  old_record text := $oldrecord$or exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed'))$oldrecord$;
  target text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p
  JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname='save_policy_endorsement_v1';
  IF definition IS NULL OR position(old_guard IN definition)=0
     OR (length(definition)-length(replace(definition,old_guard,'')))/length(old_guard)<>1
  THEN RAISE EXCEPTION 'Endorsement guard source changed; review before migrating'; END IF;
  EXECUTE replace(definition,old_guard,new_guard);

  SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p
  JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname='get_manual_endorsement_document_version_v1';
  IF definition IS NULL OR position(old_manual IN definition)=0
  THEN RAISE EXCEPTION 'Manual document verification source changed'; END IF;
  EXECUTE replace(definition,old_manual,'and public.endorsement_ai_intake_safe_for_manual_v1(i.id)');

  SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p
  JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname='get_manual_endorsement_verification_v1';
  IF definition IS NULL OR position(old_manual IN definition)=0
  THEN RAISE EXCEPTION 'Manual verification source changed'; END IF;
  EXECUTE replace(definition,old_manual,'and public.endorsement_ai_intake_safe_for_manual_v1(i.id)');

  SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p
  JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname='record_manual_endorsement_verification_v1';
  IF definition IS NULL OR position(old_record IN definition)=0
  THEN RAISE EXCEPTION 'Manual verification recording source changed'; END IF;
  EXECUTE replace(definition,old_record,'or not public.endorsement_ai_intake_safe_for_manual_v1(i.id)');
END
$patch$;
