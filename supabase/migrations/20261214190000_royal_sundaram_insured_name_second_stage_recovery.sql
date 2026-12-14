-- Royal Sundaram: second and FINAL one-use recovery for a *different* proven precommit issue.\n-- First claim ended insured_name_mismatch after a verified-source-label bug; prior ledger immutable.
-- NOT activated by this migration. The worker opt-in flag defaults OFF.
-- Never modify or delete the original terminal automatic booking ledger.
create table public.policy_intake_ai_royal_sundaram_name_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check (extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  recovery_reason text not null default 'royal_sundaram_insured_pdf_handoff_v2'
    check(recovery_reason='royal_sundaram_insured_pdf_handoff_v2'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text,
  constraint royal_sundaram_name_recovery_result_ck check(
    (state='claimed' and finished_at is null and policy_id is null and failure_code is null)
    or (state='booked' and finished_at is not null and policy_id is not null and failure_code is null)
    or (state in ('review_required','uncertain') and finished_at is not null and policy_id is null
      and failure_code ~ '^[a-z0-9_]{1,80}$')
  )
);
alter table public.policy_intake_ai_royal_sundaram_name_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_royal_sundaram_name_recovery_attempts from public,anon,authenticated;
grant select,insert,update on public.policy_intake_ai_royal_sundaram_name_recovery_attempts to service_role;

create function public.claim_ai_auto_booking_royal_sundaram_name_recovery_v1(
  p_operator_profile_id uuid,p_limit integer default 1
)
returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql security invoker
set search_path to 'public','pg_catalog'
as $claim$
begin
 if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
 if p_operator_profile_id is null or p_limit<>1 then raise exception 'invalid_royal_sundaram_claim_parameters'; end if;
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
  join public.policy_intake_ai_royal_sundaram_recovery_attempts prior on prior.intake_id=i.id
    and prior.document_id=q.document_id and prior.extraction_fingerprint=q.extraction_fingerprint
  join public.policy_intake_onboarding_drafts draft on draft.intake_id=i.id
  where i.id='26a1e6e6-a0f4-40d9-b968-b67f0240cf9c'::uuid
    and i.intake_number='PIR-261213-C69B07'
    and i.policy_type='motor' and i.processing_lane='automation'
    and i.status='in_review' and i.final_policy_id is null
    and i.assigned_to_profile_id is null
    and draft.revision=4
    and draft.draft_payload->>'vehicleClass'='PCP'
    and draft.draft_payload->>'policyProduct'='Package'
    and btrim(coalesce(draft.draft_payload->>'rmName',''))<>''
    and q.state='verified' and cardinality(q.exception_codes)=0
    and q.last_error_code is null and q.lease_id is null and q.leased_until is null
    and q.parser_id='royal_sundaram_private_car_package_native_pdf'
    and q.checks_passed=19
    and q.document_id='19c69b5a-2987-40d2-b563-f15634ae02ee'::uuid
    and q.extraction_fingerprint='03c90e7e100dc8f4ed68543afec2b1aec71d167854b64ad3de807f2ef59706af'
    and prior.operator_profile_id=p_operator_profile_id
    and prior.state='review_required' and prior.failure_code='insured_name_mismatch'
    and prior.finished_at is not null and prior.policy_id is null
    and draft.draft_payload->>'insuredName'='SUBHASH BABU'
    and exists (
      select 1 from jsonb_array_elements(coalesce(i.ocr_fields,'[]'::jsonb)) f
      where f->>'key'='insured_name'
        and f->>'value'='Mrs PRIYANKA KAUSHIK'
        and f->>'evidence'='Royal Sundaram original PDF: Insured Name'
        and (f->'page' is null or f->'page'='null'::jsonb)
    )
    and original.operator_profile_id=p_operator_profile_id
    and original.state='review_required' and original.failure_code='commercial_identity_review'
    and original.finished_at is not null and original.policy_id is null
    and not exists (select 1 from public.policy_documents p where p.source_intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_sbi_swift_variant_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_digit_b50ee3_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_icici_od_http502_recovery x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_icici_uncertain_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_nia_finalizer_auth_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_nia_handoff_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_uiic_tractor_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts x where x.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_royal_sundaram_name_recovery_attempts x where x.intake_id=i.id)
  order by i.created_at,i.id limit p_limit for update of q skip locked
 ), inserted as (
  insert into public.policy_intake_ai_royal_sundaram_name_recovery_attempts as r
    (intake_id,operator_profile_id,document_id,extraction_fingerprint)
  select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
  from eligible e on conflict do nothing
  returning r.intake_id,r.document_id,r.extraction_fingerprint
 )
 select z.intake_id,z.document_id,z.extraction_fingerprint from inserted z;
end;
$claim$;
revoke all on function public.claim_ai_auto_booking_royal_sundaram_name_recovery_v1(uuid,integer)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_royal_sundaram_name_recovery_v1(uuid,integer)
 to service_role;

create function public.finish_ai_auto_booking_royal_sundaram_name_recovery_v1(
 p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
 p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql security invoker
set search_path to 'public','pg_catalog'
as $finish$
declare changed integer;
begin
 if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
 if p_state not in ('booked','review_required','uncertain') then raise exception 'invalid_royal_sundaram_result'; end if;
 if p_state='booked' and (
   p_policy_id is null or p_failure_code is not null or not exists (
      select 1 from public.policy_intake_requests i
      join public.policies p on p.id=i.final_policy_id
      join public.policy_documents pd on pd.policy_id=p.id and pd.source_intake_id=i.id
      where i.id=p_intake_id and i.status='completed' and i.final_policy_id=p_policy_id
   )
 ) then raise exception 'royal_sundaram_booking_not_canonically_confirmed'; end if;
 if p_state<>'booked' and (p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$') then
   raise exception 'invalid_royal_sundaram_review_result'; end if;
 update public.policy_intake_ai_royal_sundaram_name_recovery_attempts r
 set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
 where r.intake_id=p_intake_id and r.document_id=p_document_id
  and r.extraction_fingerprint=p_fingerprint and r.state='claimed';
 get diagnostics changed=row_count;
 return changed=1;
end;
$finish$;
revoke all on function public.finish_ai_auto_booking_royal_sundaram_name_recovery_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.finish_ai_auto_booking_royal_sundaram_name_recovery_v1(uuid,uuid,text,text,uuid,text)
 to service_role;

-- Drift-pinned, additive finalizer authorization. Only an active, separately
-- claimed and source-pinned Royal Sundaram recovery admits the existing
-- canonical finalizer. Every other existing authorization remains unchanged.
do $rewrite$
declare
 original_body text;
 anchor text := '   )) then' || chr(10)
   || '    raise exception ''Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.'';';
 replacement text := $auth$
   ) and not exists (
      select 1 from public.policy_intake_ai_royal_sundaram_name_recovery_attempts r
      join public.policy_intake_ai_auto_booking_attempts original
       on original.intake_id=r.intake_id
      join public.policy_intake_ai_processing_queue q on q.intake_id=r.intake_id
      join public.policy_intake_documents d on d.id=r.document_id
      join public.policy_intake_ai_royal_sundaram_recovery_attempts prior on prior.intake_id=r.intake_id
        and prior.document_id=r.document_id and prior.extraction_fingerprint=r.extraction_fingerprint
      join public.policy_intake_onboarding_drafts draft on draft.intake_id=r.intake_id
      where r.intake_id=p_intake_id
        and r.intake_id='26a1e6e6-a0f4-40d9-b968-b67f0240cf9c'::uuid
        and v_intake.intake_number='PIR-261213-C69B07'
        and v_intake.policy_type='motor' and v_intake.processing_lane='automation'
        and v_intake.status='in_review'
        and v_intake.assigned_to_profile_id is null and v_intake.final_policy_id is null
        and r.operator_profile_id=v_actor and r.state='claimed'
        and r.recovery_reason='royal_sundaram_insured_pdf_handoff_v2'
        and prior.operator_profile_id=v_actor
        and prior.state='review_required' and prior.failure_code='insured_name_mismatch'
        and prior.finished_at is not null and prior.policy_id is null
        and exists (
          select 1 from jsonb_array_elements(coalesce(v_intake.ocr_fields,'[]'::jsonb)) f
          where f->>'key'='insured_name'
            and f->>'value'='Mrs PRIYANKA KAUSHIK'
            and f->>'evidence'='Royal Sundaram original PDF: Insured Name'
            and (f->'page' is null or f->'page'='null'::jsonb)
        )
        and original.operator_profile_id=v_actor
        and original.state='review_required' and original.failure_code='commercial_identity_review'
        and original.finished_at is not null and original.policy_id is null
        and original.document_id=r.document_id
        and original.extraction_fingerprint=r.extraction_fingerprint
        and q.state='verified' and cardinality(q.exception_codes)=0
        and q.parser_id='royal_sundaram_private_car_package_native_pdf' and q.checks_passed=19
        and q.document_id=r.document_id and q.extraction_fingerprint=r.extraction_fingerprint
        and r.document_id='19c69b5a-2987-40d2-b563-f15634ae02ee'::uuid
        and r.extraction_fingerprint='03c90e7e100dc8f4ed68543afec2b1aec71d167854b64ad3de807f2ef59706af'
        and d.intake_id=p_intake_id and d.is_current=true
        and d.storage_bucket=v_intake.storage_bucket and d.storage_path=v_intake.storage_path
        and draft.revision=p_expected_revision and draft.revision>=5
        and draft.draft_payload->>'vehicleClass'='PCP'
        and draft.draft_payload->>'policyProduct'='Package'
        and draft.draft_payload->>'insuredName'='Mrs PRIYANKA KAUSHIK'
        and btrim(coalesce(draft.draft_payload->>'rmName',''))<>''
        and not exists (select 1 from public.policy_documents pd where pd.source_intake_id=p_intake_id)
   )) then
    raise exception 'Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.';$auth$;
begin
 select pg_get_functiondef(p.oid) into original_body
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname='finalize_policy_intake_motor_v1'
   and pg_get_function_identity_arguments(p.oid)=
   'p_intake_id uuid, p_payload jsonb, p_expected_revision integer';
 if original_body is null or md5(original_body)<>'ccf8db2588101400ec1e7dd2effb15b6'
 then raise exception 'royal_sundaram_name_finalizer_drift'; end if;
 if (length(original_body)-length(replace(original_body,anchor,'')))<>length(anchor)
 then raise exception 'royal_sundaram_authorization_anchor_missing_or_ambiguous'; end if;
 execute replace(original_body,anchor,replacement);
end;
$rewrite$;
