-- ONLY ONE ICICI 3005 OD intake: an n8n HTTP 502 on the first
-- successful-to-verified second-stage attempt left a deterministic terminal
-- extraction_review outcome. The n8n execution itself succeeded after the
-- HTTP transport had already failed. Never reset the prior attempt.
-- Disabled by default in the worker. Run only after independent release gate.
do $drift$
declare body text;
begin
 select pg_get_functiondef(p.oid) into body
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname='finalize_policy_intake_motor_v1';
 if body is null or md5(body)<>'b38cda01b30c0c103aaa343aeca97791'
 then raise exception 'icici_od_http502_finalizer_drift'; end if;
end $drift$;

create table public.policy_intake_ai_icici_od_http502_recovery(
 intake_id uuid primary key references public.policy_intake_requests(id),
 operator_profile_id uuid not null,
 document_id uuid not null references public.policy_intake_documents(id),
 extraction_fingerprint text not null check(extraction_fingerprint~'^[a-f0-9]{64}$'),
 state text not null default 'claimed'
    check (state in ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz not null default now(),
 finished_at timestamptz,
 policy_id uuid,
 failure_code text,
 constraint icici_od_http502_result_ck check(
  (state='booked' and policy_id is not null)
  or (state<>'booked' and policy_id is null)
 )
);
alter table public.policy_intake_ai_icici_od_http502_recovery enable row level security;
revoke all on public.policy_intake_ai_icici_od_http502_recovery from public,anon,authenticated;
grant select,insert,update on public.policy_intake_ai_icici_od_http502_recovery to service_role;

create or replace function public.claim_ai_auto_booking_icici_od_http502_retry_v1(
 p_operator_profile_id uuid,p_limit integer default 1
)
returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $claim$
begin
 if current_user<>'service_role' then raise exception 'service_role_required'; end if;
 if p_operator_profile_id is null or p_limit<>1 then raise exception 'invalid_retry_parameters'; end if;
 return query
 with eligible as (
  select i.id as intake_id,q.document_id,q.extraction_fingerprint
  from public.policy_intake_requests i
  join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
  join public.policy_intake_documents d on d.id=q.document_id and d.intake_id=i.id
    and d.is_current=true and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
  join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
  join public.policy_intake_ai_canonical_recovery_attempts c on c.intake_id=i.id
  join public.policy_intake_ai_icici_od_second_stage_attempts s on s.intake_id=i.id
  join public.policy_intake_onboarding_drafts draft on draft.intake_id=i.id
  where i.intake_number='PIR-261202-083DC5'
   and i.status='in_review' and i.processing_lane='automation' and i.policy_type='motor'
   and i.assigned_to_profile_id is null and i.final_policy_id is null
   and q.state='verified' and cardinality(q.exception_codes)=0
   and q.parser_id='icici_3005_od_n8n_native_pdf' and q.checks_passed=13
   and q.extraction_fingerprint~'^[a-f0-9]{64}$'
   and a.operator_profile_id=p_operator_profile_id
   and c.operator_profile_id=p_operator_profile_id
   and s.operator_profile_id=p_operator_profile_id
   and a.state='review_required' and a.finished_at is not null
   and a.failure_code='canonical_booking_review' and a.policy_id is null
   and c.state='review_required' and c.finished_at is not null
   and c.failure_code='canonical_booking_review' and c.policy_id is null
   and c.recovery_reason='canonical_claim_authorization_fix'
   and s.state='review_required' and s.finished_at is not null
   and s.failure_code='extraction_review' and s.policy_id is null
   and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
   and c.document_id=q.document_id and c.extraction_fingerprint=q.extraction_fingerprint
   and s.document_id=q.document_id and s.extraction_fingerprint=q.extraction_fingerprint
   and draft.revision>=1
   and coalesce(nullif(trim(draft.draft_payload->>'policyNo'),''),'')<>''
   and coalesce(nullif(trim(draft.draft_payload->>'insuredName'),''),'')<>''
   and coalesce(nullif(trim(draft.draft_payload->>'chassisNo'),''),'')<>''
   and coalesce(nullif(trim(draft.draft_payload->>'engineNo'),''),'')<>''
   and not exists(select 1 from public.policies p where p.policy_no_normalized
     =upper(regexp_replace(draft.draft_payload->>'policyNo','[^A-Za-z0-9]','','g')))
   and not exists(
     select 1 from public.policy_intake_requests peer
     join public.policy_intake_onboarding_drafts peer_draft
       on peer_draft.intake_id=peer.id
     where peer.id<>i.id and peer.status not in ('rejected','completed')
       and upper(regexp_replace(peer_draft.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))
       =upper(regexp_replace(draft.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))
       and not exists(
         select 1 from public.policy_intake_ai_processing_queue peer_q
         where peer_q.intake_id=peer.id
           and (peer.created_at,peer.id)>(i.created_at,i.id)
           and peer_q.state='duplicate'
           and peer_q.exception_codes @> array['duplicate_policy']::text[]
       )
   )
   and not exists(select 1 from public.policy_intake_ai_icici_od_http502_recovery x where x.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_icici_recovery_attempts x where x.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_stranded_claim_recovery x where x.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_auto_booking_recovery_attempts x where x.intake_id=i.id)
  order by i.created_at,i.id limit p_limit
 ), inserted as (
  insert into public.policy_intake_ai_icici_od_http502_recovery as r
   (intake_id,operator_profile_id,document_id,extraction_fingerprint)
  select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint from eligible e
  on conflict on constraint policy_intake_ai_icici_od_http502_recovery_pkey do nothing
  returning r.intake_id,r.document_id,r.extraction_fingerprint
 )
 select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end;
$claim$;
revoke all on function public.claim_ai_auto_booking_icici_od_http502_retry_v1(uuid,integer)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_icici_od_http502_retry_v1(uuid,integer)
 to service_role;

create or replace function public.finish_ai_auto_booking_icici_od_http502_retry_v1(
 p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
 p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql set search_path to 'public','pg_catalog'
as $finish$
declare changed integer;
begin
 if current_user<>'service_role' then raise exception 'service_role_required'; end if;
 if p_state not in ('booked','review_required','uncertain') then raise exception 'invalid_retry_result'; end if;
 if p_state='booked' and (p_policy_id is null or p_failure_code is not null)
 then raise exception 'invalid_booked_result'; end if;
 if p_state<>'booked' and (p_policy_id is not null
  or p_failure_code is null or p_failure_code !~ '^[a-z0-9_]{1,80}$')
 then raise exception 'invalid_review_result'; end if;
 update public.policy_intake_ai_icici_od_http502_recovery r
 set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
 where r.intake_id=p_intake_id and r.document_id=p_document_id
   and r.extraction_fingerprint=p_fingerprint and r.state='claimed';
 get diagnostics changed=row_count;
 return changed=1;
end;
$finish$;
revoke all on function public.finish_ai_auto_booking_icici_od_http502_retry_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.finish_ai_auto_booking_icici_od_http502_retry_v1(uuid,uuid,text,text,uuid,text)
 to service_role;

-- Preserve the entire existing finalizer including the old active claim
-- gates, canonical booking, source validity, duplicate checks and draft CAS.
-- Add only one guarded exact-intake retry authorization branch.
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
;
