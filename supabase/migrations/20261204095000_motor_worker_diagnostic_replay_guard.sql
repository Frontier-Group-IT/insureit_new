-- INSUREIT Motor worker diagnostic recovery: operator-invoked, one time,
-- source-document-bound, no booking and no automatic activation.
-- Deploy ONLY after the reviewed diagnostic worker release is proven in prod.
--
-- The earlier worker persisted worker_retryable_failure without its cause.
-- Three December 4 cases exhausted attempts=5 and must not be globally reset.
-- This RPC permits ONE diagnostic extraction re-claim of those exact cases,
-- with the original retry history preserved in an immutable service-only ledger.
--
-- This migration alone NEVER runs the RPC, edits queue rows or books policies.

create table if not exists public.policy_intake_ai_motor_worker_diagnostic_replays (
  intake_id uuid not null references public.policy_intake_requests(id),
  document_id uuid not null references public.policy_intake_documents(id),
  prior_attempts integer not null check(prior_attempts=5),
  prior_code text not null check(prior_code='worker_retryable_failure'),
  reason text not null check(reason='post_p0_diagnostic_worker_release'),
  queued_at timestamptz not null default now(),
  primary key(intake_id,document_id)
);
alter table public.policy_intake_ai_motor_worker_diagnostic_replays enable row level security;
revoke all on public.policy_intake_ai_motor_worker_diagnostic_replays from public,anon,authenticated;
grant select,insert on public.policy_intake_ai_motor_worker_diagnostic_replays to service_role;

create or replace function public.queue_motor_worker_diagnostic_replay_v1(
  p_intake_id uuid,
  p_document_id uuid,
  p_reason text
) returns boolean
language plpgsql security invoker
set search_path to public,pg_catalog
as $$
declare
  v_attempts integer;
  v_marked uuid;
begin
  if current_user <> 'service_role' then
    raise exception 'service_role_required';
  end if;
  if p_intake_id is null or p_document_id is null
     or p_reason is distinct from 'post_p0_diagnostic_worker_release' then
    raise exception 'invalid_motor_worker_replay_request';
  end if;

  select q.attempts into v_attempts
  from public.policy_intake_ai_processing_queue q
  join public.policy_intake_requests i on i.id=q.intake_id
  join public.policy_intake_documents d on d.id=q.document_id
    and d.intake_id=i.id
    and d.is_current=true
    and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
  where q.intake_id=p_intake_id and q.document_id=p_document_id
    -- Only the three already diagnosed exhausted December 4 Motor cases.
    and i.created_at >= '2026-12-04 00:00:00+00'::timestamptz
    and i.created_at < '2026-12-05 00:00:00+00'::timestamptz
    and right(i.intake_number,6) in ('2A31F2','8D97D4','53C0E4')
    and i.policy_type='motor' and i.processing_lane='automation'
    and i.final_policy_id is null and i.assigned_to_profile_id is null
    and i.status in ('processing','ready_for_review','in_review','needs_attention')
    and q.state='failed' and q.last_error_code='worker_retryable_failure'
    and q.attempts=5 and q.lease_id is null
    and not exists (
      select 1 from public.policy_intake_ai_auto_booking_attempts a
      where a.intake_id=i.id
    )
    and not exists (
      select 1 from public.policy_intake_ai_canonical_recovery_attempts c
      where c.intake_id=i.id
    )
  for update of q skip locked;
  if not found then return false; end if;

  insert into public.policy_intake_ai_motor_worker_diagnostic_replays
    (intake_id,document_id,prior_attempts,prior_code,reason)
  values(p_intake_id,p_document_id,v_attempts,
    'worker_retryable_failure',p_reason)
  on conflict do nothing
  returning intake_id into v_marked;
  if v_marked is null then return false; end if;

  update public.policy_intake_ai_processing_queue q
    set state='pending',attempts=0,retry_after=now(),
        processed_at=null,last_error_code='motor_worker_diagnostic_replay_queued',
        updated_at=now()
  where q.intake_id=p_intake_id and q.document_id=p_document_id
    and q.state='failed' and q.attempts=5
    and q.last_error_code='worker_retryable_failure'
    and q.lease_id is null;
  if not found then
    raise exception 'replay_queue_changed_during_update';
  end if;
  return true;
end;
$$;
revoke all on function public.queue_motor_worker_diagnostic_replay_v1(uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function public.queue_motor_worker_diagnostic_replay_v1(uuid,uuid,text)
  to service_role;
