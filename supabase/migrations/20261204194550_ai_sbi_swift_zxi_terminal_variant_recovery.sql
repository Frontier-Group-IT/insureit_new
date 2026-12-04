-- INSUREIT: exact one-time SBI Swift ZXI+ old product_variant_review recovery.
-- Prior terminal auto-book audit is immutable. No booking or claim at install.
-- Source variant recognition was fixed in merged PR #5514.
-- This recovery is disabled in the worker until an explicit flag is enabled.
create table public.policy_intake_ai_sbi_swift_variant_recovery_attempts (
 intake_id uuid primary key references public.policy_intake_requests(id),
 operator_profile_id uuid not null,
 document_id uuid not null references public.policy_intake_documents(id),
 extraction_fingerprint text not null check (extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
 recovery_reason text not null default 'sbi_swift_zxi_source_variant_v1'
   check (recovery_reason='sbi_swift_zxi_source_variant_v1'),
 state text not null default 'claimed'
   check (state in ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz not null default now(),
 finished_at timestamptz,
 policy_id uuid,
 failure_code text,
 constraint sbi_swift_recovery_state_ck check (
   (state='claimed' and finished_at is null and policy_id is null and failure_code is null)
   or (state='booked' and finished_at is not null and policy_id is not null and failure_code is null)
   or (state in ('review_required','uncertain') and finished_at is not null
       and policy_id is null and failure_code ~ '^[a-z0-9_]{1,80}$')
 )
);
alter table public.policy_intake_ai_sbi_swift_variant_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_sbi_swift_variant_recovery_attempts from public,anon,authenticated;
grant select,insert,update on public.policy_intake_ai_sbi_swift_variant_recovery_attempts to service_role;

create function public.claim_ai_auto_booking_sbi_swift_variant_recovery_v1(
 p_operator_profile_id uuid, p_limit integer default 1
)
returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql security invoker
set search_path to 'public','pg_catalog'
as $claim$
begin
 if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
 if p_operator_profile_id is null or p_limit<>1 then
   raise exception 'invalid_sbi_swift_recovery_parameters'; end if;
 return query with eligible as materialized (
  select q.intake_id,q.document_id,q.extraction_fingerprint
  from public.policy_intake_requests i
  join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
  join public.policy_intake_documents d on d.id=q.document_id
    and d.intake_id=i.id and d.is_current=true
    and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
  join public.policy_intake_ai_auto_booking_attempts original on original.intake_id=i.id
    and original.document_id=q.document_id
    and original.extraction_fingerprint=q.extraction_fingerprint
  where i.id='58c61bf5-91f0-4886-97f7-1dcacaabc757'::uuid
    and i.intake_number='PIR-261203-323CB7'
    and i.policy_type='motor' and i.processing_lane='automation'
    and i.status='processing' and i.final_policy_id is null
    and i.assigned_to_profile_id is null and i.ocr_status='pending'
    and (i.ocr_fields is null or i.ocr_fields='[]'::jsonb)
    and q.state='verified' and cardinality(q.exception_codes)=0
    and q.last_error_code is null and q.lease_id is null and q.leased_until is null
    and q.parser_id='sbi_general_private_car_package_native_pdf'
    and q.checks_passed=20 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
    and original.operator_profile_id=p_operator_profile_id
    and original.state='review_required' and original.failure_code='product_variant_review'
    and original.finished_at is not null and original.policy_id is null
    and not exists (select 1 from public.policy_intake_onboarding_drafts draft
                     where draft.intake_id=i.id)
    and not exists (select 1 from public.policy_documents pd where pd.source_intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts historical_0 where historical_0.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts historical_1 where historical_1.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts historical_2 where historical_2.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_icici_od_http502_recovery historical_3 where historical_3.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_icici_od_second_stage_attempts historical_4 where historical_4.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts historical_5 where historical_5.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_icici_uncertain_recovery_attempts historical_6 where historical_6.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_nia_finalizer_auth_recovery_attempts historical_7 where historical_7.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_nia_handoff_recovery_attempts historical_8 where historical_8.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts historical_9 where historical_9.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery historical_10 where historical_10.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_tata_bh_repair_attempts historical_11 where historical_11.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_uiic_haryana_auth_repair_attempts historical_12 where historical_12.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_uiic_haryana_review_attempts historical_13 where historical_13.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_uiic_tractor_recovery_attempts historical_14 where historical_14.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_sbi_swift_variant_recovery_attempts x where x.intake_id=i.id)
  order by i.created_at,i.id limit p_limit for update of q skip locked
 ), inserted as (
  insert into public.policy_intake_ai_sbi_swift_variant_recovery_attempts as repair
    (intake_id,operator_profile_id,document_id,extraction_fingerprint)
  select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
  from eligible e on conflict do nothing
  returning repair.intake_id,repair.document_id,repair.extraction_fingerprint
 )
 select z.intake_id,z.document_id,z.extraction_fingerprint from inserted z;
end;
$claim$;
revoke all on function public.claim_ai_auto_booking_sbi_swift_variant_recovery_v1(uuid,integer)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_sbi_swift_variant_recovery_v1(uuid,integer) to service_role;

create function public.finish_ai_auto_booking_sbi_swift_variant_recovery_v1(
 p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
 p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql security invoker
set search_path to 'public','pg_catalog'
as $finish$
declare changed integer;
begin
 if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
 if p_state not in ('booked','review_required','uncertain') then
   raise exception 'invalid_sbi_swift_recovery_result'; end if;
 if p_state='booked' and (
   p_policy_id is null or p_failure_code is not null
   or not exists (
      select 1 from public.policy_intake_requests i
      join public.policies p on p.id=i.final_policy_id
      join public.policy_documents pd on pd.policy_id=p.id and pd.source_intake_id=i.id
      where i.id=p_intake_id and i.status='completed' and i.final_policy_id=p_policy_id
   )
 ) then raise exception 'sbi_swift_recovery_not_canonically_booked'; end if;
 if p_state<>'booked' and (
    p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
 ) then raise exception 'invalid_sbi_swift_recovery_review_result'; end if;
 update public.policy_intake_ai_sbi_swift_variant_recovery_attempts r
 set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
 where r.intake_id=p_intake_id and r.document_id=p_document_id
   and r.extraction_fingerprint=p_fingerprint and r.state='claimed';
 get diagnostics changed=row_count;
 return changed=1;
end;
$finish$;
revoke all on function public.finish_ai_auto_booking_sbi_swift_variant_recovery_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.finish_ai_auto_booking_sbi_swift_variant_recovery_v1(uuid,uuid,text,text,uuid,text)
 to service_role;

-- Fail-closed, drift-pinned and *additive* authorization of ONLY the exact
-- current-document SBI recovery claim; existing finalizer guards remain.
do $rewrite$
declare
 original_body text;
 anchor text := '   )) then' || chr(10)
   || '    raise exception ''Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.'';';
 replacement text := $auth$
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
   )) then
    raise exception 'Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.';$auth$;
begin
 select pg_get_functiondef(p.oid) into original_body
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname='finalize_policy_intake_motor_v1'
   and pg_get_function_identity_arguments(p.oid)=
     'p_intake_id uuid, p_payload jsonb, p_expected_revision integer';
 if original_body is null or md5(original_body)<>'058865978255e7e7cf117ffcb049b5ca'
 then raise exception 'sbi_swift_recovery_finalizer_drift'; end if;
 if (length(original_body)-length(replace(original_body,anchor,'')))<>length(anchor)
 then raise exception 'sbi_swift_recovery_finalizer_anchor_missing_or_ambiguous'; end if;
 execute replace(original_body,anchor,replacement);
end;
$rewrite$;
