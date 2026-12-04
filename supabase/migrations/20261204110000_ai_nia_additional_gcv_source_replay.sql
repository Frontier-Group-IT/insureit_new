-- INSUREIT: operator-invoked NIA GCV source-rule re-evaluation (Dec 4, 2026).
-- Prepares EXACT FOUR previously exhausted-by-source-rule cases, never a global
-- reset; must deploy AFTER NIA registered Signa / partial T1921 code verified.
-- Installing this migration does NOT invoke the RPC or book any policy.
-- The old document, errors and retry counts remain in an audited ledger.

create table if not exists public.policy_intake_ai_nia_additional_gcv_replays (
  intake_id uuid not null references public.policy_intake_requests(id),
  document_id uuid not null references public.policy_intake_documents(id),
  prior_attempts integer not null check (prior_attempts=1),
  prior_error_code text not null check (prior_error_code in (
    'nia_nia_registration_must_remain_unregistered',
    'nia_nia_untrained_vehicle_or_product_variant'
  )),
  source_rule text not null check (source_rule='nia_additional_gcv_source_v1'),
  reason text not null check (reason='post_verified_nia_source_release'),
  queued_at timestamptz not null default now(),
  primary key (intake_id,document_id)
);
alter table public.policy_intake_ai_nia_additional_gcv_replays enable row level security;
revoke all on public.policy_intake_ai_nia_additional_gcv_replays from public,anon,authenticated;
grant select,insert on public.policy_intake_ai_nia_additional_gcv_replays to service_role;

create or replace function public.queue_nia_additional_gcv_source_replay_v1(
  p_intake_id uuid,
  p_document_id uuid,
  p_reason text
) returns boolean
language plpgsql security invoker
set search_path to public,pg_catalog
as $$
declare
  v_attempts integer;
  v_code text;
  v_marked uuid;
begin
  if current_user <> 'service_role' then
    raise exception 'service_role_required';
  end if;
  if p_intake_id is null or p_document_id is null
    or p_reason is distinct from 'post_verified_nia_source_release' then
    raise exception 'invalid_nia_replay_request';
  end if;

  select q.attempts,q.last_error_code into v_attempts,v_code
  from public.policy_intake_ai_processing_queue q
  join public.policy_intake_requests i on i.id=q.intake_id
  join public.policy_intake_documents d on d.id=q.document_id
    and d.intake_id=i.id
    and d.is_current=true
    and d.storage_bucket=i.storage_bucket
    and d.storage_path=i.storage_path
  where q.intake_id=p_intake_id and q.document_id=p_document_id
    and i.created_at >= '2026-12-04 00:00:00+00'::timestamptz
    and i.created_at < '2026-12-05 00:00:00+00'::timestamptz
    and (
      (right(i.intake_number,6) in ('C506B0','5E6746','88FAE1')
        and q.last_error_code='nia_nia_registration_must_remain_unregistered')
      or (right(i.intake_number,6)='F7DCB2'
        and q.last_error_code='nia_nia_untrained_vehicle_or_product_variant')
    )
    and i.policy_type='motor' and i.processing_lane='automation'
    and i.status='processing'
    and i.final_policy_id is null and i.assigned_to_profile_id is null
    and i.ocr_status='pending'
    and q.state='exception'
    and q.parser_id='new_india_cv_native_pdf'
    and q.checks_passed=16 and q.attempts=1
    and q.lease_id is null and q.leased_until is null
    and 'cpa_premium'=any(q.field_keys)
    and 'vehicle_chassis_number'=any(q.field_keys)
    and 'vehicle_engine_number'=any(q.field_keys)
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

  insert into public.policy_intake_ai_nia_additional_gcv_replays
    (intake_id,document_id,prior_attempts,prior_error_code,source_rule,reason)
  values
    (p_intake_id,p_document_id,v_attempts,v_code,
     'nia_additional_gcv_source_v1',p_reason)
  on conflict do nothing
  returning intake_id into v_marked;
  if v_marked is null then return false; end if;

  update public.policy_intake_ai_processing_queue q
    set state='pending', attempts=0, retry_after=now(),
        processed_at=null, last_error_code='nia_additional_source_replay_queued',
        updated_at=now()
  where q.intake_id=p_intake_id and q.document_id=p_document_id
    and q.state='exception' and q.attempts=1
    and q.last_error_code=v_code and q.lease_id is null;
  if not found then
    raise exception 'nia_replay_queue_changed_during_update';
  end if;
  return true;
end;
$$;

revoke all on function public.queue_nia_additional_gcv_source_replay_v1(uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function public.queue_nia_additional_gcv_source_replay_v1(uuid,uuid,text)
  to service_role;
