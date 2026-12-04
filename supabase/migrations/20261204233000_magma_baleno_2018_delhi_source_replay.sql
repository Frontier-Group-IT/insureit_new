-- INSUREIT: one-use Magma original-PDF Delhi Baleno Sigma petrol
-- source re-evaluation. The published Magma source node only certifies a
-- Maruti Baleno Sigma 1.2, 2018, 1197cc, originally printed WAZIR PUR
-- registration DL 8 C-series. Delhi Transport's 2016 ARAI approval certifies
-- the K12M 1197cc petrol family. Fuel must be labelled external evidence.
-- No manual intake, policy, identity or terminal booking attempt is modified.
create table public.policy_intake_ai_magma_baleno_delhi_source_replays_v1 (
 intake_id uuid primary key references public.policy_intake_requests(id),
 document_id uuid not null references public.policy_intake_documents(id),
 previous_error_code text not null
  check(previous_error_code='held_source_or_identity_unverified'),
 replayed_at timestamptz not null default now()
);
alter table public.policy_intake_ai_magma_baleno_delhi_source_replays_v1 enable row level security;
revoke all on public.policy_intake_ai_magma_baleno_delhi_source_replays_v1 from public,anon,authenticated;
grant select on public.policy_intake_ai_magma_baleno_delhi_source_replays_v1 to service_role;
with eligible as materialized (
 select q.intake_id,q.document_id,q.last_error_code
 from public.policy_intake_ai_processing_queue q
 join public.policy_intake_requests i on i.id=q.intake_id
 join public.policy_intake_documents d
   on d.id=q.document_id and d.intake_id=i.id and d.is_current=true
   and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
 where i.id='9fd48c36-213a-467e-8eb3-894ba45bc594'::uuid
   and i.policy_type='motor' and i.processing_lane='automation'
   and i.status='processing' and i.final_policy_id is null
   and i.assigned_to_profile_id is null
   and i.ocr_status in ('pending','failed')
   and (i.ocr_fields is null or i.ocr_fields='[]'::jsonb)
   and q.state='exception'
   and q.exception_codes=array['extraction_failed']::text[]
   and q.last_error_code='held_source_or_identity_unverified'
   and q.parser_id is null and q.checks_passed=0 and q.attempts=1
   and q.lease_id is null and (q.leased_until is null or q.leased_until<now())
   and not exists(select 1 from public.policy_intake_onboarding_drafts d where d.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_canonical_recovery_attempts r where r.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_rulepack_replays r where r.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_magma_baleno_delhi_source_replays_v1 r where r.intake_id=i.id)
 for update of q skip locked
), recorded as (
 insert into public.policy_intake_ai_magma_baleno_delhi_source_replays_v1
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
 from recorded r
 where q.intake_id=r.intake_id and q.document_id=r.document_id
   and q.state='exception' and q.last_error_code='held_source_or_identity_unverified';
