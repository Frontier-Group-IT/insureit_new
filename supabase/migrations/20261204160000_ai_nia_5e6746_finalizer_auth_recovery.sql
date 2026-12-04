-- INSUREIT: one-time NIA PIR-261204-5E6746 canonical authorization repair.
-- PR-ONLY: installing this migration creates NO claims and books NO policies.
-- Prior original and NIA-handoff terminal audit rows are never modified.
-- The matching worker is OFF unless the exact-case environment switch is 1.
-- Fail closed if the production finalizer has changed since read-only review.

create table public.policy_intake_ai_nia_finalizer_auth_recovery_attempts (
 intake_id uuid primary key references public.policy_intake_requests(id),
 operator_profile_id uuid not null,
 document_id uuid not null references public.policy_intake_documents(id),
 extraction_fingerprint text not null
    check (extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
 recovery_reason text not null default 'nia_5e6746_finalizer_auth_repair'
    check (recovery_reason='nia_5e6746_finalizer_auth_repair'),
 state text not null default 'claimed'
    check (state in ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz not null default now(),
 finished_at timestamptz,
 policy_id uuid,
 failure_code text,
 constraint nia_finalizer_auth_recovery_state_ck check (
    (state='claimed' and finished_at is null and policy_id is null and failure_code is null)
 or (state='booked' and finished_at is not null and policy_id is not null and failure_code is null)
 or (state in ('review_required','uncertain') and finished_at is not null
     and policy_id is null and failure_code ~ '^[a-z0-9_]{1,80}$')
 )
);
alter table public.policy_intake_ai_nia_finalizer_auth_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_nia_finalizer_auth_recovery_attempts from public,anon,authenticated;
grant select,insert,update on public.policy_intake_ai_nia_finalizer_auth_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_nia_finalizer_auth_recovery_v1(
 p_operator_profile_id uuid, p_limit integer default 1
)
returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql security invoker
set search_path to 'public','pg_catalog'
as $claim$
begin
 if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
 if p_operator_profile_id is null or p_limit <> 1 then
   raise exception 'invalid_nia_finalizer_recovery_parameters';
 end if;

 return query with eligible as (
  select q.intake_id,q.document_id,q.extraction_fingerprint
  from public.policy_intake_requests i
  join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
  join public.policy_intake_documents d on d.id=q.document_id
    and d.intake_id=i.id and d.is_current=true
    and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
  join public.policy_intake_ai_auto_booking_attempts original on original.intake_id=i.id
    and original.document_id=q.document_id
    and original.extraction_fingerprint=q.extraction_fingerprint
  join public.policy_intake_ai_nia_handoff_recovery_attempts previous on previous.intake_id=i.id
    and previous.document_id=q.document_id
    and previous.extraction_fingerprint=q.extraction_fingerprint
  join public.policy_intake_onboarding_drafts draft on draft.intake_id=i.id
  join public.policy_intake_ai_nia_additional_gcv_replays replay on replay.intake_id=i.id
    and replay.document_id=q.document_id
    and replay.source_rule='nia_additional_gcv_source_v1'
  where i.id='cfa26e42-e25b-4e62-be6e-38daad0d6bd8'::uuid
    and i.intake_number='PIR-261204-5E6746'
    and i.policy_type='motor' and i.processing_lane='automation'
    and i.status='in_review' and i.final_policy_id is null
    and i.assigned_to_profile_id is null
    -- The terminal review hold must be exactly the observed deterministic failure.
    and q.state='exception'
    and q.exception_codes=array['booking_review_required']::text[]
    and q.last_error_code='bulk_conversion_review_required'
    and q.parser_id='new_india_cv_native_pdf' and q.checks_passed=16
    and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
    and q.lease_id is null and q.leased_until is null
    and original.operator_profile_id=p_operator_profile_id
    and original.state='review_required'
    and original.failure_code='canonical_booking_review'
    and original.finished_at is not null and original.policy_id is null
    and previous.operator_profile_id=p_operator_profile_id
    and previous.reason='post_certified_nia_handoff_parity_fix'
    and previous.state='review_required'
    and previous.failure_code='canonical_booking_review'
    and previous.finished_at is not null and previous.policy_id is null
    and draft.revision>=1
    and nullif(trim(draft.draft_payload->>'policyNo'),'') is not null
    and nullif(trim(draft.draft_payload->>'insuredName'),'') is not null
    and nullif(trim(draft.draft_payload->>'chassisNo'),'') is not null
    and nullif(trim(draft.draft_payload->>'engineNo'),'') is not null
    and not exists (select 1 from public.policy_documents pd where pd.source_intake_id=i.id)
    and not exists (
      select 1 from public.policies p
      where p.policy_no_normalized =
        upper(regexp_replace(draft.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))
    )
    and not exists (
      select 1 from public.policy_intake_requests peer
      join public.policy_intake_onboarding_drafts peer_draft on peer_draft.intake_id=peer.id
      where peer.id<>i.id and peer.status not in ('completed','rejected')
        and upper(regexp_replace(peer_draft.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))=
            upper(regexp_replace(draft.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))
    )
    and not exists(select 1 from public.policy_intake_ai_canonical_recovery_attempts x where x.intake_id=i.id)
    and not exists(select 1 from public.policy_intake_ai_auto_booking_recovery_attempts x where x.intake_id=i.id)
    and not exists(select 1 from public.policy_intake_ai_stranded_claim_recovery x where x.intake_id=i.id)
    and not exists(select 1 from public.policy_intake_ai_nia_finalizer_auth_recovery_attempts x where x.intake_id=i.id)
  order by i.created_at,i.id
  limit p_limit for update of q skip locked
 ), inserted as (
   insert into public.policy_intake_ai_nia_finalizer_auth_recovery_attempts as repair
     (intake_id,operator_profile_id,document_id,extraction_fingerprint)
   select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint from eligible e
   on conflict on constraint policy_intake_ai_nia_finalizer_auth_recovery_attempts_pkey do nothing
   returning repair.intake_id,repair.document_id,repair.extraction_fingerprint
 )
 select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint
 from inserted;
end;
$claim$;
revoke all on function public.claim_ai_auto_booking_nia_finalizer_auth_recovery_v1(uuid,integer)
  from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_nia_finalizer_auth_recovery_v1(uuid,integer) to service_role;

create or replace function public.finish_ai_auto_booking_nia_finalizer_auth_recovery_v1(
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
   raise exception 'invalid_nia_finalizer_recovery_result'; end if;
 if p_state='booked' and (
   p_policy_id is null or p_failure_code is not null
   or not exists (select 1 from public.policy_intake_requests i
       join public.policies p on p.id=i.final_policy_id
       join public.policy_documents pd on pd.policy_id=p.id and pd.source_intake_id=i.id
       where i.id=p_intake_id and i.status='completed' and i.final_policy_id=p_policy_id)
 ) then raise exception 'nia_finalizer_recovery_policy_not_canonically_booked'; end if;
 if p_state<>'booked' and (
   p_policy_id is not null or p_failure_code is null
   or p_failure_code !~ '^[a-z0-9_]{1,80}$'
 ) then raise exception 'invalid_nia_finalizer_recovery_review_result'; end if;
 update public.policy_intake_ai_nia_finalizer_auth_recovery_attempts r
 set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
 where r.intake_id=p_intake_id and r.document_id=p_document_id
   and r.extraction_fingerprint=p_fingerprint and r.state='claimed';
 get diagnostics changed=row_count;
 return changed=1;
end;
$finish$;
revoke all on function public.finish_ai_auto_booking_nia_finalizer_auth_recovery_v1(uuid,uuid,text,text,uuid,text)
  from public,anon,authenticated;
grant execute on function public.finish_ai_auto_booking_nia_finalizer_auth_recovery_v1(uuid,uuid,text,text,uuid,text)
  to service_role;

-- Rather than replace a 13KB security-critical booking function from an old
-- source snapshot, splice ONE authorization alternative into the exact live
-- version, rejecting *any* drift. The rest of the finalizer is unchanged.
do $rewrite$
declare
  original_body text;
  anchor text := '   )) then' || chr(10)
    || '    raise exception ''Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.'';';
  replacement text := $auth$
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
   )) then
    raise exception 'Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.';$auth$;
begin
 select pg_get_functiondef(p.oid) into original_body
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname='finalize_policy_intake_motor_v1'
   and pg_get_function_identity_arguments(p.oid)=
       'p_intake_id uuid, p_payload jsonb, p_expected_revision integer';
 if original_body is null or md5(original_body)<>'05d051d73139656aa6be52552fda3398'
 then raise exception 'nia_finalizer_recovery_finalizer_drift'; end if;
 if (length(original_body)-length(replace(original_body,anchor,'')))<>length(anchor)
 then raise exception 'nia_finalizer_recovery_anchor_missing_or_ambiguous'; end if;
 execute replace(original_body,anchor,replacement);
end;
$rewrite$;
