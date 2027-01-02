-- Separate, fail-closed PA claim lane. Does not enable PA policy creation.
-- The worker must not invoke this until atomic PA finalization is deployed.
begin;
create or replace function public.claim_iffco_pa_auto_booking_v1(
  p_operator_profile_id uuid, p_limit integer default 1
) returns table(intake_id uuid, document_id uuid, extraction_fingerprint text)
language plpgsql security invoker set search_path=public,pg_catalog as $$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit < 1 or p_limit > 3 then
    raise exception 'invalid_claim_parameters';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id=p_operator_profile_id
      and p.is_active=true and p.role in ('it_super_user','super_admin')
  ) then raise exception 'pa_operator_not_authorized'; end if;
  -- Lock selected intake rows to prevent competing claim workers from
  -- choosing the same intake concurrently. The attempt PK remains the
  -- durable second line of defense.
  return query
  with selected as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_ai_processing_queue q
    join public.policy_intake_requests i on i.id=q.intake_id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    where i.policy_type='non_motor' and i.processing_lane='automation'
      and i.assigned_to_profile_id is null and i.final_policy_id is null
      and i.status in ('ready_for_review','in_review','needs_attention')
      and q.state='verified' and q.parser_id='iffco_tokio_individual_pa_native_pdf'
      and coalesce(cardinality(q.exception_codes),-1)=0
      and q.extraction_fingerprint ~ '^[0-9a-fA-F]{64}$'
      and not exists (
        select 1 from public.policy_intake_ai_auto_booking_attempts a
        where a.intake_id=i.id
      )
    order by i.created_at,i.id limit p_limit
    for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_auto_booking_attempts
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select s.intake_id,p_operator_profile_id,s.document_id,s.extraction_fingerprint
    from selected s on conflict (intake_id) do nothing
    returning policy_intake_ai_auto_booking_attempts.intake_id,
      policy_intake_ai_auto_booking_attempts.document_id,
      policy_intake_ai_auto_booking_attempts.extraction_fingerprint
  )
  select a.intake_id,a.document_id,a.extraction_fingerprint from inserted a;
end;
$$;
revoke all on function public.claim_iffco_pa_auto_booking_v1(uuid,integer)
  from public,anon,authenticated;
grant execute on function public.claim_iffco_pa_auto_booking_v1(uuid,integer)
  to service_role;

-- Source-only replay, one exact current document per invocation.
-- Operator must first deploy the reviewed PA source route and publish the
-- approved n8n draft. This function cannot create policies or booking claims.
create table if not exists public.policy_intake_ai_iffco_pa_source_replays (
  intake_id uuid not null,
  document_id uuid not null,
  previous_parser_revision text not null,
  previous_attempts integer not null,
  previous_processed_at timestamptz,
  requested_at timestamptz not null default now(),
  primary key (intake_id,document_id)
);
alter table public.policy_intake_ai_iffco_pa_source_replays enable row level security;
revoke all on public.policy_intake_ai_iffco_pa_source_replays from public,anon,authenticated;
grant select,insert on public.policy_intake_ai_iffco_pa_source_replays to service_role;

create or replace function public.requeue_iffco_pa_source_review_v1(
  p_intake_id uuid,p_document_id uuid
) returns boolean language plpgsql security invoker set search_path=public,pg_catalog as $
declare
  q public.policy_intake_ai_processing_queue%rowtype;
  i public.policy_intake_requests%rowtype;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_intake_id is null or p_document_id is null then return false; end if;
  select * into i from public.policy_intake_requests where id=p_intake_id for update;
  if not found or i.policy_type is distinct from 'non_motor'
    or i.processing_lane is distinct from 'automation' or i.status is distinct from 'processing'
    or i.final_policy_id is not null or i.assigned_to_profile_id is not null
  then return false; end if;
  select * into q from public.policy_intake_ai_processing_queue
    where intake_id=p_intake_id and document_id=p_document_id for update;
  if not found or q.state is distinct from 'unsupported'
    or q.exception_codes is distinct from array['unsupported_layout']::text[]
    or q.parser_id is not null or q.extraction_fingerprint is not null
    or q.lease_id is not null or q.leased_until is not null then return false; end if;
  perform 1 from public.policy_intake_documents d where d.id=p_document_id
    and d.intake_id=p_intake_id and d.is_current=true
    and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path for update;
  if not found or exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=p_intake_id)
    or exists(select 1 from public.policy_intake_onboarding_drafts d where d.intake_id=p_intake_id)
  then return false; end if;
  insert into public.policy_intake_ai_iffco_pa_source_replays
    (intake_id,document_id,previous_parser_revision,previous_attempts,previous_processed_at)
  values(p_intake_id,p_document_id,q.parser_revision,q.attempts,q.processed_at)
  on conflict do nothing;
  if not found then return false; end if;
  update public.policy_intake_ai_processing_queue set state='pending',
    exception_codes='{}'::text[],field_keys='{}'::text[],checks_passed=0,
    attempts=0,retry_after=now(),processed_at=null,last_error_code=null,updated_at=now()
  where intake_id=p_intake_id and document_id=p_document_id and state='unsupported';
  if not found then raise exception 'pa_source_replay_lost_guard'; end if;
  return true;
end;
$;
revoke all on function public.requeue_iffco_pa_source_review_v1(uuid,uuid) from public,anon,authenticated;
grant execute on function public.requeue_iffco_pa_source_review_v1(uuid,uuid) to service_role;

commit;
