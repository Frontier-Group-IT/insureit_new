-- Apply only AFTER claim_ai_auto_booking_digit_b50ee3_once_20261212.sql
-- Exact 12 Dec 2026 finalizer baseline. Fail if independent DB changes landed.
-- The function is replaced atomically without touching registered policy rows.
DO $version_guard$
BEGIN
  IF to_regclass('public.policy_intake_ai_digit_b50ee3_recovery_attempts') IS NULL
  THEN RAISE EXCEPTION 'digit_b50ee3_recovery_schema_not_installed'; END IF;
  IF (SELECT md5(p.prosrc) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND p.proname='finalize_policy_intake_motor_v1')
     IS DISTINCT FROM '66cf1ba16441082540ab13b28f9dfad1'
  THEN RAISE EXCEPTION 'canonical_finalizer_changed_rebase_required'; END IF;
END $version_guard$;

CREATE OR REPLACE FUNCTION public.finalize_policy_intake_motor_v1(p_intake_id uuid, p_payload jsonb, p_expected_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
 v_actor uuid;
 v_intake public.policy_intake_requests%rowtype;
 v_draft public.policy_intake_onboarding_drafts%rowtype;
 v_policy_result jsonb;
 v_policy_id uuid;
 v_document public.policy_intake_documents%rowtype;
begin
 v_actor:=nullif(p_payload #>> '{meta,requestedBy}','')::uuid;
 if v_actor is null then raise exception 'Policy Intake finalization requires an authenticated actor.'; end if;
 select * into v_intake from public.policy_intake_requests where id=p_intake_id for update;
 if v_intake.id is null then raise exception 'Policy Intake not found.'; end if;
 if v_intake.status<>'in_review' then raise exception 'Policy Intake is not in review.'; end if;
 if v_intake.assigned_to_profile_id is distinct from v_actor then
  if v_intake.assigned_to_profile_id is not null or
   (not exists (
     select 1 from public.policy_intake_ai_auto_booking_attempts a
     join public.policy_intake_ai_processing_queue q on q.intake_id=a.intake_id
     join public.policy_intake_documents d on d.id=a.document_id
     where a.intake_id=p_intake_id and a.operator_profile_id=v_actor
       and a.state='claimed'
       and q.state='verified' and cardinality(q.exception_codes)=0
       and q.document_id=a.document_id
       and q.extraction_fingerprint=a.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket
       and d.storage_path=v_intake.storage_path
   ) and not exists (
     select 1 from public.policy_intake_ai_canonical_recovery_attempts c
     join public.policy_intake_ai_processing_queue q on q.intake_id=c.intake_id
     join public.policy_intake_documents d on d.id=c.document_id
     where c.intake_id=p_intake_id and c.operator_profile_id=v_actor
       and c.state='claimed'
       and c.recovery_reason='canonical_claim_authorization_fix'
       and q.state='verified' and cardinality(q.exception_codes)=0
       and q.document_id=c.document_id
       and q.extraction_fingerprint=c.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket
       and d.storage_path=v_intake.storage_path
   ) and not exists (
     -- Exact five-case second-stage ICICI OD: never permits other intakes,
     -- stale PDFs, unverified queues or a mismatched verified operator.
     select 1 from public.policy_intake_ai_icici_od_second_stage_attempts s
     join public.policy_intake_ai_processing_queue q on q.intake_id=s.intake_id
     join public.policy_intake_documents d on d.id=s.document_id
     join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=s.intake_id
     join public.policy_intake_ai_canonical_recovery_attempts c on c.intake_id=s.intake_id
     where s.intake_id=p_intake_id
       and v_intake.intake_number in (
         'PIR-261202-C5CCC9','PIR-261202-083DC5','PIR-261202-15C491',
         'PIR-261202-62A411','PIR-261202-0FC191'
       )
       and v_intake.processing_lane='automation'
       and v_intake.assigned_to_profile_id is null
       and v_intake.final_policy_id is null
       and s.operator_profile_id=v_actor
       and s.state='claimed'
       and a.operator_profile_id=v_actor and c.operator_profile_id=v_actor
       and a.state='review_required' and a.finished_at is not null
       and a.failure_code='canonical_booking_review' and a.policy_id is null
       and c.state='review_required' and c.finished_at is not null
       and c.failure_code='canonical_booking_review' and c.policy_id is null
       and c.recovery_reason='canonical_claim_authorization_fix'
       and a.document_id=s.document_id
       and a.extraction_fingerprint=s.extraction_fingerprint
       and c.document_id=s.document_id
       and c.extraction_fingerprint=s.extraction_fingerprint
       and q.state='verified' and cardinality(q.exception_codes)=0
       and q.parser_id='icici_3005_od_n8n_native_pdf'
       and q.checks_passed=13
       and q.document_id=s.document_id
       and q.extraction_fingerprint=s.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket
       and d.storage_path=v_intake.storage_path
   ) and not exists (
     -- Single deterministic retry after HTTP 502, exclusively for the
     -- source-verified 083DC5 intake. Never a general replay bypass.
     select 1 from public.policy_intake_ai_icici_od_http502_recovery r
     join public.policy_intake_ai_processing_queue q on q.intake_id=r.intake_id
     join public.policy_intake_documents d on d.id=r.document_id
     join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=r.intake_id
     join public.policy_intake_ai_canonical_recovery_attempts c on c.intake_id=r.intake_id
     join public.policy_intake_ai_icici_od_second_stage_attempts s on s.intake_id=r.intake_id
     where r.intake_id=p_intake_id
       and v_intake.intake_number='PIR-261202-083DC5'
       and v_intake.processing_lane='automation'
       and v_intake.assigned_to_profile_id is null
       and v_intake.final_policy_id is null
       and r.operator_profile_id=v_actor and r.state='claimed'
       and a.operator_profile_id=v_actor
       and c.operator_profile_id=v_actor
       and s.operator_profile_id=v_actor
       and a.state='review_required' and a.finished_at is not null
       and a.failure_code='canonical_booking_review' and a.policy_id is null
       and c.state='review_required' and c.finished_at is not null
       and c.failure_code='canonical_booking_review' and c.policy_id is null
       and c.recovery_reason='canonical_claim_authorization_fix'
       and s.state='review_required' and s.finished_at is not null
       and s.failure_code='extraction_review' and s.policy_id is null
       and a.document_id=r.document_id and a.extraction_fingerprint=r.extraction_fingerprint
       and c.document_id=r.document_id and c.extraction_fingerprint=r.extraction_fingerprint
       and s.document_id=r.document_id and s.extraction_fingerprint=r.extraction_fingerprint
       and q.state='verified' and cardinality(q.exception_codes)=0
       and q.parser_id='icici_3005_od_n8n_native_pdf' and q.checks_passed=13
       and q.document_id=r.document_id and q.extraction_fingerprint=r.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket and d.storage_path=v_intake.storage_path
   ) and not exists (
     select 1 from public.policy_intake_ai_icici_recovery_attempts ir
     join public.policy_intake_ai_processing_queue q on q.intake_id=ir.intake_id
     join public.policy_intake_documents d on d.id=ir.document_id
     where ir.intake_id=p_intake_id
       and ir.operator_profile_id=v_actor
       and ir.state='claimed'
       and ir.recovery_reason='icici_3005_verified_handoff_fix'
       and q.state='verified' and cardinality(q.exception_codes)=0
       and q.parser_id='icici_3005_n8n_native_pdf'
       and q.checks_passed=13
       and q.document_id=ir.document_id
       and q.extraction_fingerprint=ir.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket
       and d.storage_path=v_intake.storage_path
   ) and not exists (
     -- Recovery authorization is strictly tied to original Go Digit B50EE3:
     -- one current PDF, original terminal pre-commit hold, one service-only
     -- claimed recovery ledger and the SAME authenticated IT operator.
     -- This is a finalizer AUTHORIZATION check, never an extraction bypass
     -- or permission to create duplicates/ignore coverage and OTP.
     select 1 from public.policy_intake_ai_digit_b50ee3_recovery_attempts recover
     join public.policy_intake_ai_processing_queue q on q.intake_id=recover.intake_id
     join public.policy_intake_documents d on d.id=recover.document_id
     join public.policy_intake_ai_auto_booking_attempts old on old.intake_id=recover.intake_id
     where recover.intake_id=p_intake_id
       and p_intake_id='3d3130ea-1fa5-4ac8-b4a0-c9aab70ce204'::uuid
       and v_intake.intake_number='PIR-261210-B50EE3'
       and v_intake.processing_lane='automation'
       and v_intake.final_policy_id is null
       and v_intake.assigned_to_profile_id is null
       and recover.operator_profile_id=v_actor
       and recover.state='claimed'
       and old.operator_profile_id=v_actor
       and old.state='review_required'
       and old.failure_code='extraction_review'
       and old.finished_at is not null and old.policy_id is null
       and old.document_id=recover.document_id
       and old.extraction_fingerprint=recover.extraction_fingerprint
       and q.state='verified' and cardinality(q.exception_codes)=0
       and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
       and q.checks_passed=18
       and q.document_id=recover.document_id
       and q.extraction_fingerprint=recover.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket
       and d.storage_path=v_intake.storage_path
   ) and not exists (
     select 1 from public.policy_intake_ai_reconciled_recovery_attempts r
     join public.policy_intake_ai_processing_queue q on q.intake_id=r.intake_id
     join public.policy_intake_documents d on d.id=r.document_id
     where r.intake_id=p_intake_id and r.operator_profile_id=v_actor
       and r.state='claimed' and r.recovery_reason='digit_atomic_noncommit_reconciled'
       and q.state='verified' and cardinality(q.exception_codes)=0
       and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
       and q.checks_passed=18
       and q.document_id=r.document_id and q.extraction_fingerprint=r.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket
       and d.storage_path=v_intake.storage_path
   ) and not exists (
     select 1 from public.policy_intake_ai_uiic_tractor_recovery_attempts r
     join public.policy_intake_ai_processing_queue q on q.intake_id=r.intake_id
     join public.policy_intake_documents d on d.id=r.document_id
     where r.intake_id=p_intake_id and r.operator_profile_id=v_actor
       and r.state='claimed' and r.recovery_reason='uiic_tractor_atomic_noncommit_reconciled'
       and q.state='exception' and q.exception_codes=array['booking_review_required']::text[]
       and q.parser_id='united_india_tractor_tp_native_pdf'
       and q.checks_passed=18
       and q.document_id=r.document_id and q.extraction_fingerprint=r.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket
       and d.storage_path=v_intake.storage_path
   ) and not exists (
     select 1 from public.policy_intake_ai_icici_uncertain_recovery_attempts r
     join public.policy_intake_ai_processing_queue q on q.intake_id=r.intake_id
     join public.policy_intake_documents d on d.id=r.document_id
     where r.intake_id=p_intake_id and r.operator_profile_id=v_actor
       and r.state='claimed' and r.recovery_reason='icici_3005_atomic_noncommit_reconciled'
       and q.state='verified' and cardinality(q.exception_codes)=0
       and q.parser_id='icici_3005_n8n_native_pdf' and q.checks_passed=13
       and q.document_id=r.document_id and q.extraction_fingerprint=r.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket
       and d.storage_path=v_intake.storage_path
   ) and not exists (
    select 1 from public.policy_intake_ai_uiic_haryana_auth_repair_attempts repair
    join public.policy_intake_ai_processing_queue q on q.intake_id=repair.intake_id
    join public.policy_intake_documents d on d.id=repair.document_id
    where repair.intake_id=p_intake_id and v_intake.intake_number='PIR-261127-50714A'
      and repair.operator_profile_id=v_actor and repair.state='claimed'
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='united_india_gcv_haryana_mahindra_split_gst_native_pdf'
      and q.checks_passed=18 and q.document_id=repair.document_id
      and q.extraction_fingerprint=repair.extraction_fingerprint
      and d.intake_id=p_intake_id and d.is_current=true
      and d.storage_bucket=v_intake.storage_bucket
      and d.storage_path=v_intake.storage_path
   ) and not exists (
    select 1 from public.policy_intake_ai_tata_bh_repair_attempts repair
    join public.policy_intake_ai_processing_queue q on q.intake_id=repair.intake_id
    join public.policy_intake_documents d on d.id=repair.document_id
    where repair.intake_id=p_intake_id and v_intake.intake_number='PIR-261201-8D0360'
      and repair.operator_profile_id=v_actor and repair.state='claimed'
      and q.state in ('exception','verified')
      and q.exception_codes in (array['booking_review_required']::text[],'{}'::text[])
      and q.parser_id='tata_aig_private_car_saod_n8n_native_pdf'
      and q.checks_passed=18 and q.document_id=repair.document_id
      and q.extraction_fingerprint=repair.extraction_fingerprint
      and d.intake_id=p_intake_id and d.is_current=true
      and d.storage_bucket=v_intake.storage_bucket
      and d.storage_path=v_intake.storage_path

   ) and not exists (
     select 1 from public.policy_intake_ai_nia_finalizer_auth_recovery_attempts repair
     join public.policy_intake_ai_auto_booking_attempts original
       on original.intake_id=repair.intake_id
     join public.policy_intake_ai_nia_handoff_recovery_attempts first_recovery
       on first_recovery.intake_id=repair.intake_id
     join public.policy_intake_ai_processing_queue q on q.intake_id=repair.intake_id
     join public.policy_intake_documents d on d.id=repair.document_id
     where repair.intake_id=p_intake_id
       and repair.intake_id='cfa26e42-e25b-4e62-be6e-38daad0d6bd8'::uuid
       and v_intake.intake_number='PIR-261204-5E6746'
       and v_intake.policy_type='motor' and v_intake.processing_lane='automation'
       and v_intake.status='in_review'
       and v_intake.assigned_to_profile_id is null and v_intake.final_policy_id is null
       and repair.operator_profile_id=v_actor and repair.state='claimed'
       and repair.recovery_reason='nia_5e6746_finalizer_auth_repair'
       and original.operator_profile_id=v_actor
       and original.state='review_required'
       and original.failure_code='canonical_booking_review'
       and original.finished_at is not null and original.policy_id is null
       and first_recovery.operator_profile_id=v_actor
       and first_recovery.reason='post_certified_nia_handoff_parity_fix'
       and first_recovery.state='review_required'
       and first_recovery.failure_code='canonical_booking_review'
       and first_recovery.finished_at is not null and first_recovery.policy_id is null
       and original.document_id=repair.document_id
       and original.extraction_fingerprint=repair.extraction_fingerprint
       and first_recovery.document_id=repair.document_id
       and first_recovery.extraction_fingerprint=repair.extraction_fingerprint
       -- Re-parsed current PDF MUST have restored verified 16/16 state.
       and q.state='verified' and cardinality(q.exception_codes)=0
       and q.parser_id='new_india_cv_native_pdf' and q.checks_passed=16
       and q.document_id=repair.document_id
       and q.extraction_fingerprint=repair.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket
       and d.storage_path=v_intake.storage_path
       and not exists(select 1 from public.policy_documents pd where pd.source_intake_id=p_intake_id)

   ) and not exists (
     select 1 from public.policy_intake_ai_sbi_swift_variant_recovery_attempts repair
     join public.policy_intake_ai_auto_booking_attempts original
       on original.intake_id=repair.intake_id
     join public.policy_intake_ai_processing_queue q on q.intake_id=repair.intake_id
     join public.policy_intake_documents d on d.id=repair.document_id
     where repair.intake_id=p_intake_id
       and repair.intake_id='58c61bf5-91f0-4886-97f7-1dcacaabc757'::uuid
       and v_intake.intake_number='PIR-261203-323CB7'
       and v_intake.policy_type='motor' and v_intake.processing_lane='automation'
       and v_intake.status in ('processing','in_review')
       and v_intake.assigned_to_profile_id is null and v_intake.final_policy_id is null
       and repair.operator_profile_id=v_actor and repair.state='claimed'
       and repair.recovery_reason='sbi_swift_zxi_source_variant_v1'
       and original.operator_profile_id=v_actor
       and original.state='review_required'
       and original.failure_code='product_variant_review'
       and original.finished_at is not null and original.policy_id is null
       and original.document_id=repair.document_id
       and original.extraction_fingerprint=repair.extraction_fingerprint
       and q.state='verified' and cardinality(q.exception_codes)=0
       and q.parser_id='sbi_general_private_car_package_native_pdf' and q.checks_passed=20
       and q.document_id=repair.document_id
       and q.extraction_fingerprint=repair.extraction_fingerprint
       and d.intake_id=p_intake_id and d.is_current=true
       and d.storage_bucket=v_intake.storage_bucket
       and d.storage_path=v_intake.storage_path
       and not exists (select 1 from public.policy_documents pd where pd.source_intake_id=p_intake_id)

   ) and not exists (
    SELECT 1 FROM public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries repair
    JOIN public.policy_intake_ai_auto_booking_attempts original ON original.intake_id=repair.intake_id
    JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=repair.intake_id
    JOIN public.policy_intake_documents d ON d.id=repair.document_id
    JOIN public.policy_intake_ai_uiic_motorcycle_tp_canonical_replays replay
      ON replay.intake_id=repair.intake_id AND replay.document_id=repair.document_id
    WHERE repair.intake_id=p_intake_id AND repair.intake_id IN (
      'f9d7d07c-68a3-4919-b87f-b9d9a24907ee'::uuid,
      'd5b59319-d5c7-4fd9-b129-610d50234af6'::uuid,
      '7e874e1e-37da-4cf1-9cb4-85bfd44e48e9'::uuid
    )
      AND v_intake.policy_type='motor' AND v_intake.processing_lane='automation'
      AND v_intake.status='in_review' AND v_intake.final_policy_id IS NULL
      AND v_intake.assigned_to_profile_id IS NULL
      AND repair.operator_profile_id=v_actor AND repair.state='claimed'
      AND repair.recovery_reason='uiic_motorcycle_tp_twp_class_parity_v1'
      AND original.operator_profile_id=v_actor AND original.state='review_required'
      AND original.failure_code='commercial_identity_review'
      AND original.finished_at IS NOT NULL AND original.policy_id IS NULL
      AND original.document_id=repair.document_id
      AND original.extraction_fingerprint=repair.extraction_fingerprint
      AND q.state IN ('exception','verified')
      AND q.exception_codes IN (ARRAY['booking_review_required']::text[],'{}'::text[])
      AND q.parser_id='united_india_motorcycle_tp_native_pdf' AND q.checks_passed=17
      AND q.document_id=repair.document_id AND q.extraction_fingerprint=repair.extraction_fingerprint
      AND d.intake_id=p_intake_id AND d.is_current=true
      AND d.storage_bucket=v_intake.storage_bucket AND d.storage_path=v_intake.storage_path
      AND NOT EXISTS(SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=p_intake_id)

   ) AND NOT EXISTS (
     SELECT 1 FROM public.policy_intake_ai_uiic_ef9191_second_stage_attempts stage2
     JOIN public.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries stage1
       ON stage1.intake_id=stage2.intake_id
     JOIN public.policy_intake_ai_auto_booking_attempts original
       ON original.intake_id=stage2.intake_id
     JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=stage2.intake_id
     JOIN public.policy_intake_documents d ON d.id=stage2.document_id
     WHERE stage2.intake_id=p_intake_id
       AND stage2.intake_id='7e874e1e-37da-4cf1-9cb4-85bfd44e48e9'::uuid
       AND v_intake.intake_number='PIR-261202-EF9191'
       AND v_intake.policy_type='motor' AND v_intake.processing_lane='automation'
       AND v_intake.status='in_review' AND v_intake.assigned_to_profile_id IS NULL
       AND v_intake.final_policy_id IS NULL
       AND stage2.operator_profile_id=v_actor AND stage2.state='claimed'
       AND stage2.reason='stale_uiic_motorcycle_name_extraction_gate_v1'
       AND stage1.operator_profile_id=v_actor AND stage1.state='review_required'
       AND stage1.failure_code='extraction_review'
       AND stage1.policy_id IS NULL AND stage1.finished_at IS NOT NULL
       AND stage1.document_id=stage2.document_id
       AND stage1.extraction_fingerprint=stage2.extraction_fingerprint
       AND original.operator_profile_id=v_actor AND original.state='review_required'
       AND original.failure_code='commercial_identity_review'
       AND original.policy_id IS NULL AND original.finished_at IS NOT NULL
       AND original.document_id=stage2.document_id
       AND original.extraction_fingerprint=stage2.extraction_fingerprint
       AND q.state='verified' AND cardinality(q.exception_codes)=0
       AND q.parser_id='united_india_motorcycle_tp_native_pdf'
       AND q.checks_passed=17 AND q.document_id=stage2.document_id
       AND q.extraction_fingerprint=stage2.extraction_fingerprint
       AND d.intake_id=p_intake_id AND d.is_current=true
       AND d.storage_bucket=v_intake.storage_bucket
       AND d.storage_path=v_intake.storage_path
       AND NOT EXISTS(SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=p_intake_id)

   ) AND NOT EXISTS (
      SELECT 1 FROM public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts uk14
      JOIN public.policy_intake_ai_auto_booking_attempts original
        ON original.intake_id=uk14.intake_id
      JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=uk14.intake_id
      JOIN public.policy_intake_documents d ON d.id=uk14.document_id
      JOIN public.policy_intake_ai_uiic_lpk909_model_reparse_audit model
        ON model.intake_id=uk14.intake_id AND model.document_id=uk14.document_id
      WHERE uk14.intake_id=p_intake_id
        AND uk14.intake_id='43c8ded8-6f79-4f4d-a496-b1b0d908987b'::uuid
        AND v_intake.intake_number='PIR-261204-37BCA2'
        AND v_intake.policy_type='motor' AND v_intake.processing_lane='automation'
        AND v_intake.status IN ('processing','in_review')
        AND v_intake.assigned_to_profile_id IS NULL
        AND v_intake.final_policy_id IS NULL
        AND uk14.operator_profile_id=v_actor AND uk14.state='claimed'
        AND uk14.reason='uiic_uk14_lpk_original_pdf_source_admission_v1'
        AND uk14.original_fingerprint=model.previous_fingerprint
        AND original.operator_profile_id=v_actor
        AND original.state='review_required'
        AND original.failure_code='source_pdf_review'
        AND original.finished_at IS NOT NULL AND original.policy_id IS NULL
        AND original.document_id=uk14.document_id
        AND original.extraction_fingerprint=uk14.original_fingerprint
        AND q.state='verified' AND cardinality(q.exception_codes)=0
        AND q.parser_id='united_india_gcv_native_pdf' AND q.checks_passed=18
        AND q.document_id=uk14.document_id
        AND q.extraction_fingerprint=uk14.extraction_fingerprint
        AND uk14.extraction_fingerprint<>uk14.original_fingerprint
        AND d.intake_id=p_intake_id AND d.is_current=true
        AND d.storage_bucket=v_intake.storage_bucket
        AND d.storage_path=v_intake.storage_path
        AND NOT EXISTS (
          SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=p_intake_id
        )

   ) AND NOT EXISTS (
      SELECT 1 FROM public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts pb
      JOIN public.policy_intake_ai_auto_booking_attempts original
        ON original.intake_id=pb.intake_id
      JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=pb.intake_id
      JOIN public.policy_intake_documents d ON d.id=pb.document_id
      JOIN public.policy_intake_ai_uiic_pb_tata_signa_replay_audit source
        ON source.intake_id=pb.intake_id AND source.document_id=pb.document_id
      WHERE pb.intake_id=p_intake_id
        AND pb.intake_id='73eaf092-888f-4004-b964-5a3dacbc036d'::uuid
        AND v_intake.intake_number='PIR-261205-0D9A8D'
        AND v_intake.policy_type='motor' AND v_intake.processing_lane='automation'
        AND v_intake.status IN ('processing','in_review')
        AND v_intake.assigned_to_profile_id IS NULL
        AND v_intake.final_policy_id IS NULL
        AND pb.operator_profile_id=v_actor AND pb.state='claimed'
        AND pb.reason='uiic_pb_tata_verified_split_gst_canonical_v1'
        AND original.operator_profile_id=v_actor AND original.state='review_required'
        AND original.failure_code='source_pdf_review'
        AND original.finished_at IS NOT NULL AND original.policy_id IS NULL
        AND original.document_id=pb.document_id
        AND original.extraction_fingerprint=pb.extraction_fingerprint
        AND q.state IN ('exception','verified')
        AND q.exception_codes IN
          (ARRAY['booking_review_required']::text[],ARRAY[]::text[])
        AND q.parser_id='united_india_gcv_punjab_split_gst_native_pdf'
        AND q.checks_passed=18
        AND q.document_id=pb.document_id
        AND q.extraction_fingerprint=pb.extraction_fingerprint
        AND q.extraction_fingerprint='f73ad041f7c5ff1c66b6763e55bcc4f068389156a7c61dd6df90bc3bd4f291a4'
        AND source.source_policy_number='2009003126P113722520'
        AND d.intake_id=p_intake_id AND d.is_current=true
        AND d.storage_bucket=v_intake.storage_bucket
        AND d.storage_path=v_intake.storage_path
        AND NOT EXISTS(
          SELECT 1 FROM public.policy_documents pd WHERE pd.source_intake_id=p_intake_id
        )
   )) then
    raise exception 'Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.';
  end if;
 end if;
 if v_intake.final_policy_id is not null then raise exception 'Policy Intake is already finalized.'; end if;
 select * into v_draft from public.policy_intake_onboarding_drafts where intake_id=p_intake_id for update;
 if v_draft.intake_id is null then raise exception 'Policy Intake draft is missing.'; end if;
 if v_draft.revision<>p_expected_revision then raise exception 'Policy Intake draft changed. Reload before finalizing.'; end if;
 v_policy_result:=public.onboard_motor_policy_commercial_status_v2(p_payload);
 v_policy_id:=nullif(v_policy_result->>'policyId','')::uuid;
 if coalesce((v_policy_result->>'ok')::boolean,false) is not true or v_policy_id is null
 then raise exception 'Policy booking did not return a valid policy.'; end if;
 select * into v_document from public.policy_intake_documents
 where intake_id=p_intake_id and is_current
 order by created_at desc limit 1;
 if v_document.id is null then raise exception 'Current Policy Intake document is missing.'; end if;
 insert into public.policy_documents(
  policy_id,document_type,file_name,storage_bucket,storage_path,
  mime_type,file_size,uploaded_by,source_intake_id,source_intake_document_id
 ) values (
  v_policy_id,'policy_copy',v_document.file_name,v_document.storage_bucket,
  v_document.storage_path,v_document.mime_type,v_document.file_size,
  v_actor,p_intake_id,v_document.id
 )
 on conflict(storage_bucket,storage_path) do update
 set policy_id=excluded.policy_id,
     document_type=excluded.document_type,
     source_intake_id=excluded.source_intake_id,
     source_intake_document_id=excluded.source_intake_document_id,
     uploaded_by=excluded.uploaded_by,
     updated_at=now();
 update public.policy_intake_requests
 set status='completed',final_policy_id=v_policy_id,finalized_by_profile_id=v_actor,
     finalized_at=now(),attention_reason=null where id=p_intake_id;
 delete from public.policy_intake_onboarding_drafts where intake_id=p_intake_id;
 return v_policy_result;
end; $function$
