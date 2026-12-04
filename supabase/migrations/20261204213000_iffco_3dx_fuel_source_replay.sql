-- IFFCO JCB 3DX 4765cc original-PDF fuel re-evaluation, exact one-use case.
-- This is a replay claim, NOT booking or verification. Only the newly
-- deployed source model-family rule may produce an updated verified result.
create table public.policy_intake_ai_iffco_3dx_fuel_replay_v1 (
 intake_id uuid primary key references public.policy_intake_requests(id),
 document_id uuid not null references public.policy_intake_documents(id),
 old_extraction_fingerprint text not null check(old_extraction_fingerprint ~ '^[a-f0-9]{64}$'),
 replayed_at timestamptz not null default now()
);
alter table public.policy_intake_ai_iffco_3dx_fuel_replay_v1 enable row level security;
revoke all on public.policy_intake_ai_iffco_3dx_fuel_replay_v1 from public,anon,authenticated;
grant select on public.policy_intake_ai_iffco_3dx_fuel_replay_v1 to service_role;

with eligible as materialized (
 select q.intake_id,q.document_id,q.extraction_fingerprint
 from public.policy_intake_ai_processing_queue q
 join public.policy_intake_requests i on i.id=q.intake_id
 join public.policy_intake_documents d on d.id=q.document_id
   and d.intake_id=i.id and d.is_current=true
   and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
 where i.id='f1765f66-71f5-482e-aa27-2221af1bb7ba'::uuid
   and i.policy_type='motor' and i.processing_lane='automation'
   and i.status='processing' and i.final_policy_id is null
   and i.assigned_to_profile_id is null
   and i.ocr_status in ('pending','failed')
   and (i.ocr_fields is null or i.ocr_fields='[]'::jsonb)
   and q.state='exception'
   and q.exception_codes=array['missing_field']::text[]
   and q.last_error_code is null
   and q.parser_id='iffco_tokio_cv_native_pdf'
   and q.checks_passed=18
   and q.lease_id is null and (q.leased_until is null or q.leased_until<now())
   and q.extraction_fingerprint ~ '^[a-f0-9]{64}$'
   and q.field_keys @> array['vehicle_model','vehicle_make','vehicle_capacity']::text[]
   and not (q.field_keys @> array['vehicle_fuel_type']::text[])
   and not exists(select 1 from public.policy_intake_onboarding_drafts dr where dr.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_canonical_recovery_attempts r where r.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_rulepack_replays r where r.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_iffco_3dx_fuel_replay_v1 r where r.intake_id=i.id)
 for update of q skip locked
), claimed as (
 insert into public.policy_intake_ai_iffco_3dx_fuel_replay_v1
   (intake_id,document_id,old_extraction_fingerprint)
 select intake_id,document_id,extraction_fingerprint from eligible
 on conflict do nothing
 returning intake_id,document_id,old_extraction_fingerprint
)
update public.policy_intake_ai_processing_queue q
 set state='pending', exception_codes='{}'::text[],field_keys='{}'::text[],
     parser_id=null,checks_passed=0,extraction_fingerprint=null,
     attempts=0,retry_after=now(),last_error_code=null,processed_at=null,
     updated_at=now(),lease_id=null,leased_until=null
 from claimed c
 where q.intake_id=c.intake_id and q.document_id=c.document_id
   and q.extraction_fingerprint=c.old_extraction_fingerprint
   and q.state='exception';
