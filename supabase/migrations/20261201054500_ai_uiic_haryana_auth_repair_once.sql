-- Source-scoped repair for the verified 2026-11-30 Haryana recovery.
-- The earlier recovery was deterministically rejected BEFORE any booking write
-- because the canonical finalizer did not recognize its new recovery ledger.
-- Preserve both prior ledgers, require an authenticated worker claim, and
-- never replay an uncertain outcome or manufacture vehicle/policy identity.
create table if not exists public.policy_intake_ai_uiic_haryana_auth_repair_attempts (
 intake_id uuid primary key references public.policy_intake_requests(id),
 operator_profile_id uuid not null,
 document_id uuid not null references public.policy_intake_documents(id),
 extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
 state text not null default 'claimed' check(state in ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz not null default now(),
 finished_at timestamptz,
 policy_id uuid,
 failure_code text
);
alter table public.policy_intake_ai_uiic_haryana_auth_repair_attempts enable row level security;
revoke all on public.policy_intake_ai_uiic_haryana_auth_repair_attempts from public,anon,authenticated;
grant select,insert,update on public.policy_intake_ai_uiic_haryana_auth_repair_attempts to service_role;

create or replace function public.claim_ai_auto_booking_uiic_haryana_auth_repair_v1(
 p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql set search_path to 'public','pg_catalog'
as $function$
begin
 if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
 if p_operator_profile_id is null or p_limit<>1 then raise exception 'invalid_claim_parameters'; end if;
 return query
 with eligible as (
  select q.intake_id,q.document_id,q.extraction_fingerprint
  from public.policy_intake_requests i
  join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
  join public.policy_intake_documents d on d.id=q.document_id
    and d.intake_id=i.id and d.is_current=true
    and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
  join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
    and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
  join public.policy_intake_ai_uiic_haryana_review_attempts h on h.intake_id=i.id
    and h.document_id=q.document_id and h.extraction_fingerprint=q.extraction_fingerprint
  join public.policy_intake_onboarding_drafts draft on draft.intake_id=i.id
  where i.id='697a4714-d32e-44a4-ba6d-66d84e64449b'::uuid
    and i.intake_number='PIR-261127-50714A'
    and i.policy_type='motor' and i.status='in_review'
    and i.final_policy_id is null and i.assigned_to_profile_id is null
    and q.state='verified' and cardinality(q.exception_codes)=0
    and q.parser_id='united_india_gcv_haryana_mahindra_split_gst_native_pdf'
    and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
    and a.operator_profile_id=p_operator_profile_id and h.operator_profile_id=p_operator_profile_id
    and a.state='review_required' and a.failure_code='commercial_evidence_review'
    and a.policy_id is null and a.finished_at is not null
    and h.state='review_required' and h.failure_code='canonical_booking_review'
    and h.finished_at is not null and h.policy_id is null
    and draft.revision>=1
    and length(trim(coalesce(draft.draft_payload->>'policyNo','')))>0
    and length(trim(coalesce(draft.draft_payload->>'chassisNo','')))>0
    -- No ambiguous prior canonical finalization, even through unrelated routes.
    and not exists(select 1 from public.policy_documents pd
      where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
    and not exists(select 1 from public.audit_logs log where log.record_id=i.id)
    and not exists(select 1 from public.policies p
      where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
        =regexp_replace(upper(draft.draft_payload->>'policyNo'),'[^A-Z0-9]','','g'))
    and not exists(select 1 from public.vehicles v
      where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
        =regexp_replace(upper(draft.draft_payload->>'chassisNo'),'[^A-Z0-9]','','g'))
    and not exists(select 1 from public.policy_intake_ai_uiic_haryana_auth_repair_attempts prior where prior.intake_id=i.id)
    and not exists(select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
    and not exists(select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
    and not exists(select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
    and not exists(select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
  limit 1 for update of i skip locked
 ), inserted as (
  insert into public.policy_intake_ai_uiic_haryana_auth_repair_attempts as rec
   (intake_id,operator_profile_id,document_id,extraction_fingerprint)
  select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint from eligible e
  on conflict on constraint policy_intake_ai_uiic_haryana_auth_repair_attempts_pkey do nothing
  returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
 )
 select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_uiic_haryana_auth_repair_v1(
 p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
 p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
 if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
 if p_state not in ('booked','review_required','uncertain') then raise exception 'invalid_attempt_result'; end if;
 if p_state='booked' then
  if p_policy_id is null or p_failure_code is not null
    or not exists(select 1 from public.policies p where p.id=p_policy_id)
  then raise exception 'invalid_booked_result'; end if;
 elsif p_policy_id is not null or p_failure_code is null
   or p_failure_code !~ '^[a-z0-9_]{1,80}$'
 then raise exception 'invalid_review_result'; end if;
 update public.policy_intake_ai_uiic_haryana_auth_repair_attempts rec
 set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
 where rec.intake_id=p_intake_id and rec.document_id=p_document_id
   and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
 get diagnostics changed=row_count;
 return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_uiic_haryana_auth_repair_v1(uuid,integer) from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_uiic_haryana_auth_repair_v1(uuid,uuid,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_uiic_haryana_auth_repair_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_uiic_haryana_auth_repair_v1(uuid,uuid,text,text,uuid,text) to service_role;

-- Preserve the established canonical finalizer and its existing security
-- checks verbatim, adding ONE extra narrow OR authorization route. Abort if
-- the expected live function body has changed since review.
do $haryana$
declare base_definition text; expected_tail text;
begin
 select pg_get_functiondef('public.finalize_policy_intake_motor_v1(uuid,jsonb,integer)'::regprocedure)
 into base_definition;
 expected_tail := E'   )) then\n    raise exception ''Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.'';';
 if base_definition is null
   or length(base_definition)-length(replace(base_definition,expected_tail,''))<>length(expected_tail)
   or position('policy_intake_ai_uiic_haryana_auth_repair_attempts' in base_definition)>0
 then raise exception 'haryana_auth_repair_finalizer_guard_changed'; end if;
 base_definition:=replace(base_definition,expected_tail,
 E'   ) and not exists (\n'
 || E'    select 1 from public.policy_intake_ai_uiic_haryana_auth_repair_attempts repair\n'
 || E'    join public.policy_intake_ai_processing_queue q on q.intake_id=repair.intake_id\n'
 || E'    join public.policy_intake_documents d on d.id=repair.document_id\n'
 || E'    where repair.intake_id=p_intake_id and v_intake.intake_number=''PIR-261127-50714A''\n'
 || E'      and repair.operator_profile_id=v_actor and repair.state=''claimed''\n'
 || E'      and q.state=''verified'' and cardinality(q.exception_codes)=0\n'
 || E'      and q.parser_id=''united_india_gcv_haryana_mahindra_split_gst_native_pdf''\n'
 || E'      and q.checks_passed=18 and q.document_id=repair.document_id\n'
 || E'      and q.extraction_fingerprint=repair.extraction_fingerprint\n'
 || E'      and d.intake_id=p_intake_id and d.is_current=true\n'
 || E'      and d.storage_bucket=v_intake.storage_bucket\n'
 || E'      and d.storage_path=v_intake.storage_path\n'
 || E'   )) then\n'
 || E'    raise exception ''Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.'';');
 execute base_definition;
end $haryana$;
