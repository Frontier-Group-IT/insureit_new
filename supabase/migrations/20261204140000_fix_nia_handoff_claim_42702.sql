-- Exact PostgreSQL 42702 production hotfix: unqualified RETURNING conflicted
-- with RETURNS TABLE output variables. All source/identity/lease/ledger guards
-- are byte-for-byte unchanged. Does not claim, book, requeue or reset anything.
create or replace function public.claim_ai_auto_booking_nia_handoff_recovery_v1(
 p_operator_profile_id uuid,
 p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql security invoker
set search_path to public,pg_catalog
as $$
begin
 if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
 if p_operator_profile_id is null or p_limit <> 1
   then raise exception 'invalid_nia_handoff_recovery_parameters'; end if;
 return query
 with eligible as (
  select q.intake_id,q.document_id,q.extraction_fingerprint
  from public.policy_intake_ai_processing_queue q
  join public.policy_intake_requests i on i.id=q.intake_id
  join public.policy_intake_documents d
    on d.id=q.document_id and d.intake_id=i.id and d.is_current=true
    and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
  join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
    and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    and a.operator_profile_id=p_operator_profile_id
  join public.policy_intake_onboarding_drafts draft on draft.intake_id=i.id
  join public.policy_intake_ai_nia_additional_gcv_replays replay
    on replay.intake_id=i.id and replay.document_id=q.document_id
    and replay.source_rule='nia_additional_gcv_source_v1'
  where i.id='cfa26e42-e25b-4e62-be6e-38daad0d6bd8'::uuid
    and right(i.intake_number,6)='5E6746'
    and i.policy_type='motor' and i.processing_lane='automation'
    and i.status='in_review'
    and i.assigned_to_profile_id is null and i.final_policy_id is null
    and q.state='exception'
    and q.exception_codes=array['booking_review_required']::text[]
    and q.last_error_code='nia_registration_must_remain_unregistered'
    and q.parser_id='new_india_cv_native_pdf' and q.checks_passed=16
    and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
    and q.lease_id is null and q.leased_until is null
    and draft.revision>=1
    and a.state='review_required'
    and a.failure_code='canonical_booking_review'
    and a.finished_at is not null and a.policy_id is null
    and not exists (select 1 from public.policy_documents pd where pd.source_intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts c where c.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts ar where ar.intake_id=i.id)
    and not exists (select 1 from public.policy_intake_ai_nia_handoff_recovery_attempts prior where prior.intake_id=i.id)
  order by i.created_at,i.id
  limit p_limit for update of q skip locked
 ), inserted as (
  insert into public.policy_intake_ai_nia_handoff_recovery_attempts as nia_claim
    (intake_id,operator_profile_id,document_id,extraction_fingerprint)
  select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
  from eligible e
  on conflict on constraint policy_intake_ai_nia_handoff_recovery_attempts_pkey do nothing
  returning nia_claim.intake_id,nia_claim.document_id,nia_claim.extraction_fingerprint
 )
 select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint
 from inserted;
end;
$$;

