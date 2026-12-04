-- Exact one-use current-PDF source replay for Tata AIG Two Wheeler TA20.
-- Published n8n rule now separately itemizes TA20 into third-party property
-- damage, not owner CPA or paid driver liability. Only this original failed
-- extraction is eligible; BH registration conflict and all prior bookings stay.
create table public.policy_intake_ai_tata_two_wheeler_ta20_source_replay_v1 (
 intake_id uuid primary key references public.policy_intake_requests(id),
 document_id uuid not null references public.policy_intake_documents(id),
 previous_error_code text not null check(previous_error_code='n8n_review_required'),
 replayed_at timestamptz not null default now()
);
alter table public.policy_intake_ai_tata_two_wheeler_ta20_source_replay_v1 enable row level security;
revoke all on public.policy_intake_ai_tata_two_wheeler_ta20_source_replay_v1 from public,anon,authenticated;
grant select on public.policy_intake_ai_tata_two_wheeler_ta20_source_replay_v1 to service_role;

with eligible as materialized (
 select q.intake_id,q.document_id,q.last_error_code
 from public.policy_intake_ai_processing_queue q
 join public.policy_intake_requests i on i.id=q.intake_id
 join public.policy_intake_documents d on d.id=q.document_id and d.intake_id=i.id
   and d.is_current=true and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
 where i.id='51112e3d-e52e-4ba4-8a15-71f511cb3afe'::uuid
   and i.policy_type='motor' and i.processing_lane='automation'
   and i.status='processing' and i.final_policy_id is null
   and i.assigned_to_profile_id is null
   and i.ocr_status in ('pending','failed')
   and (i.ocr_fields is null or i.ocr_fields='[]'::jsonb)
   and q.state='exception'
   and q.exception_codes=array['extraction_failed']::text[]
   and q.last_error_code='n8n_review_required'
   and q.parser_id is null and q.checks_passed=0 and q.attempts=1
   and q.lease_id is null and (q.leased_until is null or q.leased_until<now())
   and not exists(select 1 from public.policy_intake_onboarding_drafts draft where draft.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_canonical_recovery_attempts cr where cr.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_rulepack_replays r where r.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_tata_two_wheeler_ta20_source_replay_v1 old where old.intake_id=i.id)
 for update of q skip locked
), claimed as (
 insert into public.policy_intake_ai_tata_two_wheeler_ta20_source_replay_v1
  (intake_id,document_id,previous_error_code)
 select intake_id,document_id,last_error_code from eligible
 on conflict do nothing
 returning intake_id,document_id
)
update public.policy_intake_ai_processing_queue q
 set state='pending',exception_codes='{}'::text[],field_keys='{}'::text[],
     parser_id=null,checks_passed=0,extraction_fingerprint=null,
     attempts=0,retry_after=now(),last_error_code=null,processed_at=null,
     updated_at=now(),lease_id=null,leased_until=null
 from claimed c
 where q.intake_id=c.intake_id and q.document_id=c.document_id
   and q.state='exception' and q.last_error_code='n8n_review_required';
