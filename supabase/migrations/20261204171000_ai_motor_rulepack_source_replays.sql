-- INSUREIT: additive source-rulepack replay registry (no parser/booking changes).
-- Only an approved NEW rule revision may requeue an old extraction exception once
-- per current PDF. The original OCR, draft, booked policy and source copy remain.
create table if not exists public.policy_intake_ai_rulepack_registry (
 rule_id text not null,
 rule_revision integer not null check (rule_revision between 1 and 1000000),
 prior_error_code text not null check (prior_error_code ~ '^[a-z0-9_]{1,240}$'),
 is_enabled boolean not null default false,
 created_at timestamptz not null default now(),
 primary key (rule_id,rule_revision),
 constraint rulepack_registry_id check (rule_id ~ '^[a-z0-9_]{3,100}$')
);
alter table public.policy_intake_ai_rulepack_registry enable row level security;
revoke all on public.policy_intake_ai_rulepack_registry from public,anon,authenticated;
grant select on public.policy_intake_ai_rulepack_registry to service_role;

create table if not exists public.policy_intake_ai_rulepack_replays (
 intake_id uuid not null references public.policy_intake_requests(id),
 document_id uuid not null references public.policy_intake_documents(id),
 rule_id text not null,
 rule_revision integer not null,
 prior_error_code text not null,
 queued_at timestamptz not null default now(),
 primary key(intake_id,document_id,rule_id,rule_revision),
 foreign key(rule_id,rule_revision)
   references public.policy_intake_ai_rulepack_registry(rule_id,rule_revision)
);
alter table public.policy_intake_ai_rulepack_replays enable row level security;
revoke all on public.policy_intake_ai_rulepack_replays from public,anon,authenticated;
grant select,insert on public.policy_intake_ai_rulepack_replays to service_role;

-- This revision is intentionally restricted to the n8n registration_complete
-- exception. No other failed parser or verified/human-reviewed Intake is reset.
insert into public.policy_intake_ai_rulepack_registry
 (rule_id,rule_revision,prior_error_code,is_enabled)
values ('nia_rj_rto_only_unregistered_v1',1,
        'n8n_failed_checks__registration_complete',true)
on conflict (rule_id,rule_revision) do nothing;

create or replace function public.requeue_ai_policy_rulepack_v1(p_max integer default 6)
returns integer
language plpgsql
security invoker
set search_path to 'public','pg_catalog'
as $rulepack$
declare n integer;
begin
 if current_user <> 'service_role' then
   raise exception 'service_role_required';
 end if;
 if p_max < 1 or p_max > 12 then
   raise exception 'invalid_rulepack_replay_batch_size';
 end if;

 with candidates as materialized (
   select q.intake_id,q.document_id,q.last_error_code,
          rule.rule_id,rule.rule_revision
   from public.policy_intake_ai_processing_queue q
   join public.policy_intake_requests i on i.id=q.intake_id
   join public.policy_intake_documents d
     on d.id=q.document_id and d.intake_id=i.id and d.is_current=true
     and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
   join public.policy_intake_ai_rulepack_registry rule
     on rule.is_enabled=true and rule.prior_error_code=q.last_error_code
   where q.state in ('exception','unsupported')
     and q.lease_id is null
     and (q.leased_until is null or q.leased_until<now())
     and q.checks_passed=0 and q.parser_id is null
     and q.last_error_code is not null
     and i.policy_type='motor'
     and i.processing_lane='automation'
     and i.status='processing' and i.final_policy_id is null
     and i.assigned_to_profile_id is null
     and i.ocr_status in ('pending','failed')
     and (i.ocr_fields is null or i.ocr_fields='[]'::jsonb)
     and not exists (
       select 1 from public.policy_intake_onboarding_drafts draft
       where draft.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_auto_booking_attempts booking
       where booking.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior_0
       where prior_0.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_canonical_recovery_attempts prior_1
       where prior_1.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior_2
       where prior_2.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_icici_od_http502_recovery prior_3
       where prior_3.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_icici_od_second_stage_attempts prior_4
       where prior_4.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_icici_recovery_attempts prior_5
       where prior_5.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_icici_uncertain_recovery_attempts prior_6
       where prior_6.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_nia_finalizer_auth_recovery_attempts prior_7
       where prior_7.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_nia_handoff_recovery_attempts prior_8
       where prior_8.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior_9
       where prior_9.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_stranded_claim_recovery prior_10
       where prior_10.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_tata_bh_repair_attempts prior_11
       where prior_11.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_uiic_haryana_auth_repair_attempts prior_12
       where prior_12.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_uiic_haryana_review_attempts prior_13
       where prior_13.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_uiic_tractor_recovery_attempts prior_14
       where prior_14.intake_id=i.id
     )
     and not exists (
       select 1 from public.policy_intake_ai_rulepack_replays previous
       where previous.intake_id=q.intake_id
         and previous.document_id=q.document_id
         and previous.rule_id=rule.rule_id
         and previous.rule_revision=rule.rule_revision
     )
   order by q.updated_at,q.intake_id
   limit p_max for update of q skip locked
 ), recorded as (
   insert into public.policy_intake_ai_rulepack_replays as replay
     (intake_id,document_id,rule_id,rule_revision,prior_error_code)
   select c.intake_id,c.document_id,c.rule_id,c.rule_revision,c.last_error_code
   from candidates c
   on conflict do nothing
   returning replay.intake_id,replay.document_id
 ), requeued as (
   update public.policy_intake_ai_processing_queue q
   set state='pending',exception_codes='{}'::text[],field_keys='{}'::text[],
       parser_id=null,checks_passed=0,extraction_fingerprint=null,
       attempts=0,retry_after=now(),last_error_code=null,processed_at=null,
       updated_at=now(),lease_id=null,leased_until=null
   from recorded r
   where q.intake_id=r.intake_id and q.document_id=r.document_id
     and q.state in ('exception','unsupported')
   returning q.intake_id
 )
 select count(*) into n from requeued;
 return n;
end;
$rulepack$;
revoke all on function public.requeue_ai_policy_rulepack_v1(integer)
 from public,anon,authenticated;
grant execute on function public.requeue_ai_policy_rulepack_v1(integer) to service_role;
