-- INSUREIT: bounded, once-only recovery for five already-source-verified ICICI OD intakes.
-- No policy creation here. The existing verified operator, current-PDF source,
-- canonical financial/identity/ownership checks and transaction remain final.
-- This function is inert unless explicitly invoked by the guarded server worker.
-- Never reset an old terminal booking ledger or retry an uncertain outcome.
create or replace function public.claim_ai_auto_booking_icici_od_once_v1(
  p_operator_profile_id uuid,
  p_limit integer default 2
)
returns table(intake_id uuid, document_id uuid, extraction_fingerprint text)
language plpgsql
set search_path to 'public', 'pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then
    raise exception 'service_role_required';
  end if;
  if p_operator_profile_id is null or p_limit < 1 or p_limit > 2 then
    raise exception 'invalid_claim_parameters';
  end if;

  return query
  with eligible as (
    select q.intake_id, q.document_id, q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket
      and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id
      and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_onboarding_drafts draft on draft.intake_id=i.id
    where i.intake_number in (
      'PIR-261202-C5CCC9','PIR-261202-083DC5','PIR-261202-15C491',
      'PIR-261202-62A411','PIR-261202-0FC191'
    )
      and i.processing_lane='automation'
      and i.policy_type='motor'
      and i.status='in_review'
      and i.assigned_to_profile_id is null
      and i.final_policy_id is null
      and q.state='verified'
      and cardinality(q.exception_codes)=0
      and q.parser_id='icici_3005_od_n8n_native_pdf'
      and q.checks_passed=13
      and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and draft.revision>=1
      and coalesce(nullif(trim(draft.draft_payload->>'policyNo'),''),'')<>''
      and coalesce(nullif(trim(draft.draft_payload->>'insuredName'),''),'')<>''
      and coalesce(nullif(trim(draft.draft_payload->>'chassisNo'),''),'')<>''
      and coalesce(nullif(trim(draft.draft_payload->>'engineNo'),''),'')<>''
      and a.operator_profile_id=p_operator_profile_id
      and a.state='review_required'
      and a.failure_code='canonical_booking_review'
      and a.finished_at is not null
      and a.policy_id is null
      -- Prevent a second policy from being registered under the exact number.
      -- The downstream canonical duplicate rules remain authoritative too.
      and not exists (
        select 1 from public.policies p
        where p.policy_no_normalized = upper(regexp_replace(
          draft.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'
        ))
      )
      -- All existing or uncertain recovery attempts exclude this cohort;
      -- successful claims create a NEW row, not a reset of the old ledger.
      and not exists (
        select 1 from public.policy_intake_ai_canonical_recovery_attempts prior
        where prior.intake_id=i.id
      )
      and not exists (
        select 1 from public.policy_intake_ai_icici_recovery_attempts prior
        where prior.intake_id=i.id
      )
      and not exists (
        select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior
        where prior.intake_id=i.id
      )
      and not exists (
        select 1 from public.policy_intake_ai_stranded_claim_recovery prior
        where prior.intake_id=i.id
      )
    order by i.created_at,i.id
    limit p_limit
  ), inserted as (
    insert into public.policy_intake_ai_canonical_recovery_attempts as c
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_canonical_recovery_attempts_pkey do nothing
    returning c.intake_id,c.document_id,c.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint
  from inserted;
end;
$function$;

revoke all on function public.claim_ai_auto_booking_icici_od_once_v1(uuid,integer)
  from public, anon, authenticated;
grant execute on function public.claim_ai_auto_booking_icici_od_once_v1(uuid,integer)
  to service_role;
