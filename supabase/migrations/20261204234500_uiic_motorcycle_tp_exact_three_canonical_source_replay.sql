-- INSUREIT: one-use ORIGINAL-PDF re-evaluation after UIIC Motorcycle TP
-- canonical admission code is deployed (PR #5546). Do NOT run beforehand.
-- Pinned to three currently unbooked 17/17 source-certified review holds.
-- This is NOT a booking and does not bypass customer/vehicle/duplicate checks.
-- The immutable old source-review acknowledgements are retained.
create table public.policy_intake_ai_uiic_motorcycle_tp_canonical_replays (
 intake_id uuid primary key references public.policy_intake_requests(id),
 document_id uuid not null references public.policy_intake_documents(id),
 original_fingerprint text not null check(original_fingerprint ~ '^[a-f0-9]{64}$'),
 original_checks smallint not null check(original_checks=17),
 original_attempts integer not null check(original_attempts>=1),
 replayed_at timestamptz not null default now()
);
alter table public.policy_intake_ai_uiic_motorcycle_tp_canonical_replays enable row level security;
revoke all on public.policy_intake_ai_uiic_motorcycle_tp_canonical_replays
 from public,anon,authenticated;
grant select on public.policy_intake_ai_uiic_motorcycle_tp_canonical_replays to service_role;

-- A new original-PDF processing attempt is permitted exactly once per
-- intake and only when all original proof, document, queue and assignment
-- guards are unchanged. No old terminal booking attempts are reset.
with candidate as materialized (
 select q.intake_id,q.document_id,q.extraction_fingerprint,
        q.checks_passed,q.attempts
 from public.policy_intake_ai_processing_queue q
 join public.policy_intake_requests i on i.id=q.intake_id
 join public.policy_intake_documents d on d.id=q.document_id
   and d.intake_id=i.id and d.is_current=true
   and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
 join public.policy_intake_ai_uiic_source_candidate_review_acks ack
   on ack.intake_id=i.id and ack.document_id=q.document_id
   and ack.parser_id=q.parser_id
   and ack.extraction_fingerprint=q.extraction_fingerprint
 where (i.id,q.document_id,q.extraction_fingerprint) in (
   ('f9d7d07c-68a3-4919-b87f-b9d9a24907ee'::uuid,
    '8618c8bd-2460-435f-b5a0-9431d5616c43'::uuid,
    'eca0f86e8d7e3ae364927c3d9fc940a12c77295f34979be3f30c2bc929075c84'),
   ('d5b59319-d5c7-4fd9-b129-610d50234af6'::uuid,
    'bb39850c-e8f4-42b9-a0ca-5d49f8ec802e'::uuid,
    'b68f053e41f8c283990b5d607b02bf83af9d7b670453f9a13e6fd011cc7b3f96'),
   ('7e874e1e-37da-4cf1-9cb4-85bfd44e48e9'::uuid,
    'bb044cb4-f102-4b8a-be92-14b3a62a5875'::uuid,
    '41a977efe9124f41d290808813701610fa8bf169251ade97d0c2be14d0cba403')
 )
 and i.policy_type='motor' and i.processing_lane='automation'
 and i.status='processing' and i.final_policy_id is null
 and i.assigned_to_profile_id is null and i.ocr_status='pending'
 and (i.ocr_fields is null or i.ocr_fields='[]'::jsonb)
 and q.state='exception'
 and q.parser_id='united_india_motorcycle_tp_native_pdf'
 and q.checks_passed=17 and q.attempts=1
 and q.exception_codes=array['booking_review_required']::text[]
 and q.last_error_code='uiic_canonical_product_admission_pending'
 and cardinality(q.field_keys)=23
 and q.extraction_fingerprint ~ '^[a-f0-9]{64}$'
 and q.lease_id is null and q.leased_until is null
 and not exists(select 1 from public.policy_intake_ai_auto_booking_attempts a
                where a.intake_id=i.id)
 and not exists(select 1 from public.policy_intake_onboarding_drafts dr
                where dr.intake_id=i.id)
 and not exists(select 1 from public.policy_documents pd
                where pd.source_intake_id=i.id)
 and not exists(select 1 from public.policy_intake_ai_uiic_motorcycle_tp_canonical_replays r
                where r.intake_id=i.id)
 for update of q skip locked
), recorded as (
 insert into public.policy_intake_ai_uiic_motorcycle_tp_canonical_replays
    (intake_id,document_id,original_fingerprint,original_checks,original_attempts)
 select c.intake_id,c.document_id,c.extraction_fingerprint,
        c.checks_passed,c.attempts from candidate c
 on conflict do nothing
 returning intake_id,document_id,original_fingerprint
)
update public.policy_intake_ai_processing_queue q
set state='pending',exception_codes='{}'::text[],field_keys='{}'::text[],
    parser_id=null,checks_passed=0,extraction_fingerprint=null,
    attempts=0,retry_after=now(),last_error_code=null,
    processed_at=null,lease_id=null,leased_until=null,updated_at=now()
from recorded r
where q.intake_id=r.intake_id and q.document_id=r.document_id
  and q.extraction_fingerprint=r.original_fingerprint
  and q.state='exception';
