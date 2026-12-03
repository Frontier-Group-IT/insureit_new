-- CANDIDATE, NOT A DEPLOYABLE MIGRATION. Never apply alongside older single-case replacements.
-- Source: live production pg_get_functiondef(public.finalize_policy_intake_motor_v1)
-- Exact authoritative definition MD5=05d051d73139656aa6be52552fda3398, checked 2026-12-03.
-- Both additive guards & atomic terminal booked completions are exact-case only.
-- Preserve all earlier authorization branches and normal Motor commercial call.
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
 v_agent_a_changed integer;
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
    -- Agent A: ONLY exact 797E39 with its new terminal-preserving once-only claim.
    select 1 from public.policy_intake_ai_iffco_797e39_recovery recovery
    join public.policy_intake_ai_processing_queue q on q.intake_id=recovery.intake_id
    join public.policy_intake_documents doc on doc.id=recovery.document_id
    join public.policy_intake_ai_auto_booking_attempts original on original.intake_id=recovery.intake_id
    where recovery.intake_id=p_intake_id and v_intake.intake_number='PIR-261202-797E39'
      and v_intake.processing_lane='automation' and v_intake.assigned_to_profile_id is null
      and v_intake.final_policy_id is null and recovery.operator_profile_id=v_actor
      and recovery.state='claimed' and recovery.draft_revision=p_expected_revision
      and recovery.source_sha256 ~ '^[a-f0-9]{64}$'
      and original.operator_profile_id=v_actor
      and original.state='review_required' and original.finished_at is not null
      and original.failure_code='commercial_identity_review' and original.policy_id is null
      and original.document_id=recovery.document_id
      and original.extraction_fingerprint=recovery.extraction_fingerprint
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='iffco_tokio_cv_native_pdf' and q.checks_passed=18
      and q.document_id=recovery.document_id and q.extraction_fingerprint=recovery.extraction_fingerprint
      and doc.intake_id=p_intake_id and doc.is_current=true
      and doc.storage_bucket=v_intake.storage_bucket and doc.storage_path=v_intake.storage_path
   ) and not exists (
    -- Agent A exact stale-BH 8D0360: ONLY newly claimed post-repair source.
    select 1 from public.policy_intake_ai_tata_8d0360_bh_recovery recovery
    join public.policy_intake_ai_tata_8d0360_bh_repairs repair on repair.intake_id=recovery.intake_id
    join public.policy_intake_ai_processing_queue q on q.intake_id=recovery.intake_id
    join public.policy_intake_documents doc on doc.id=recovery.document_id
    join public.policy_intake_ai_auto_booking_attempts original on original.intake_id=recovery.intake_id
    join public.policy_intake_ai_tata_bh_repair_attempts prior on prior.intake_id=recovery.intake_id
    where recovery.intake_id=p_intake_id and v_intake.intake_number='PIR-261201-8D0360'
      and v_intake.processing_lane='automation' and v_intake.assigned_to_profile_id is null
      and v_intake.final_policy_id is null and recovery.operator_profile_id=v_actor
      and recovery.state='claimed' and recovery.draft_revision=p_expected_revision
      and recovery.source_sha256 ~ '^[a-f0-9]{64}$'
      and repair.operator_profile_id=v_actor and repair.document_id=recovery.document_id
      and repair.extraction_fingerprint=recovery.extraction_fingerprint
      and repair.source_sha256=recovery.source_sha256 and repair.repaired_revision=recovery.draft_revision
      and prior.operator_profile_id=v_actor and prior.state='review_required'
      and prior.failure_code='extraction_review' and prior.finished_at is not null
      and prior.policy_id is null and prior.document_id=recovery.document_id
      and prior.extraction_fingerprint=recovery.extraction_fingerprint
      and original.operator_profile_id=v_actor and original.state='review_required'
      and original.finished_at is not null and original.failure_code='canonical_booking_review'
      and original.policy_id is null and original.document_id=recovery.document_id
      and original.extraction_fingerprint=recovery.extraction_fingerprint
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='tata_aig_private_car_saod_n8n_native_pdf' and q.checks_passed=18
      and q.document_id=recovery.document_id and q.extraction_fingerprint=recovery.extraction_fingerprint
      and doc.intake_id=p_intake_id and doc.is_current=true
      and doc.storage_bucket=v_intake.storage_bucket and doc.storage_path=v_intake.storage_path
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
 if v_intake.intake_number='PIR-261202-797E39' then
  -- Final ledger update is part of the SAME SQL transaction as canonical booking.
  -- Any mismatched/missing authorization forces the entire policy to roll back.
  update public.policy_intake_ai_iffco_797e39_recovery recovery
  set state='booked',policy_id=v_policy_id,finished_at=now()
  where recovery.intake_id=p_intake_id and recovery.operator_profile_id=v_actor
    and recovery.state='claimed' and recovery.draft_revision=p_expected_revision
    and recovery.document_id=v_document.id;
  get diagnostics v_agent_a_changed=row_count;
  if v_agent_a_changed<>1 then
    raise exception 'IFFCO recovery completion lacks a unique live authorization.';
  end if;
 end if;
 if v_intake.intake_number='PIR-261201-8D0360' and exists (
    select 1 from public.policy_intake_ai_tata_8d0360_bh_recovery
    where intake_id=p_intake_id and operator_profile_id=v_actor
      and state='claimed' and document_id=v_document.id
      and draft_revision=p_expected_revision
 ) then
  -- Exact new immutable claim finishes inside the same policy transaction.
  -- Existing older Tata repair claim path is intentionally unchanged.
  update public.policy_intake_ai_tata_8d0360_bh_recovery recovery
  set state='booked',policy_id=v_policy_id,finished_at=now()
  where recovery.intake_id=p_intake_id and recovery.operator_profile_id=v_actor
    and recovery.state='claimed' and recovery.draft_revision=p_expected_revision
    and recovery.document_id=v_document.id;
  get diagnostics v_agent_a_changed=row_count;
  if v_agent_a_changed<>1 then
    raise exception 'Tata BH once-only recovery completion authorization changed.';
  end if;
 end if;
 delete from public.policy_intake_onboarding_drafts where intake_id=p_intake_id;
 return v_policy_result;
end; $function$;
