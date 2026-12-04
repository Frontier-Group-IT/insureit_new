-- INSUREIT UIIC source-only candidate reconciliation, no booking or OCR rewrites.
-- Existing 17/17 motorcycle TP and 18/18 private-car bundled extractions
-- must not be mislabeled as unsupported merely because canonical onboarding
-- is not yet approved for these product families.
create table public.policy_intake_ai_uiic_source_candidate_review_acks (
  intake_id uuid not null references public.policy_intake_requests(id),
  document_id uuid not null references public.policy_intake_documents(id),
  parser_id text not null check(parser_id in (
    'united_india_motorcycle_tp_native_pdf',
    'united_india_private_car_bundled_native_pdf')),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[0-9a-f]{64}$'),
  acknowledged_at timestamptz not null default now(),
  primary key(intake_id,document_id)
);
alter table public.policy_intake_ai_uiic_source_candidate_review_acks enable row level security;
revoke all on public.policy_intake_ai_uiic_source_candidate_review_acks from public, anon, authenticated;
grant select on public.policy_intake_ai_uiic_source_candidate_review_acks to service_role;

-- Do not reset a previously completed extraction, a manually assigned
-- Intake, any pre-existing booking attempt, or an original replaced PDF.
-- The ack and queue classification update occur in the SAME transaction.
with qualified as materialized (
 select q.intake_id,q.document_id,q.parser_id,q.extraction_fingerprint
 from public.policy_intake_ai_processing_queue q
 join public.policy_intake_requests i on i.id=q.intake_id
 join public.policy_intake_documents d on d.id=q.document_id
   and d.intake_id=i.id and d.is_current=true
   and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
 where i.policy_type='motor' and i.processing_lane='automation'
   and i.status='processing' and i.final_policy_id is null
   and i.assigned_to_profile_id is null
   and i.ocr_status in ('pending','failed')
   and (i.ocr_fields is null or i.ocr_fields='[]'::jsonb)
   and q.state='unsupported' and q.last_error_code is null
   and q.lease_id is null and q.leased_until is null
   and q.extraction_fingerprint ~ '^[0-9a-f]{64}$'
   and cardinality(q.field_keys)>=20
   and (
     (q.parser_id='united_india_motorcycle_tp_native_pdf' and q.checks_passed=17
       and q.exception_codes=array['unsupported_layout','unverified_parser',
         'missing_field','manufacturer_unmatched','financial_reconciliation']::text[])
     or
     (q.parser_id='united_india_private_car_bundled_native_pdf' and q.checks_passed=18
       and q.exception_codes=array['unsupported_layout','unverified_parser',
         'missing_field','financial_reconciliation','bundled_validity']::text[])
   )
   and not exists(select 1 from public.policy_intake_onboarding_drafts dr where dr.intake_id=i.id)
   and not exists(select 1 from public.policy_intake_ai_auto_booking_attempts b where b.intake_id=i.id)
   and exists(select 1 from public.policy_intake_ai_rulepack_replays r
     where r.intake_id=i.id and r.document_id=q.document_id
       and r.rule_id in ('uiic_motorcycle_tp_source_candidate_v1',
         'uiic_private_car_bundled_source_candidate_v1'))
   and not exists(select 1 from public.policy_intake_ai_uiic_source_candidate_review_acks ack
      where ack.intake_id=i.id and ack.document_id=q.document_id)
 for update of q skip locked
), acked as (
 insert into public.policy_intake_ai_uiic_source_candidate_review_acks
    (intake_id,document_id,parser_id,extraction_fingerprint)
 select q.intake_id,q.document_id,q.parser_id,q.extraction_fingerprint from qualified q
 on conflict do nothing
 returning intake_id,document_id,parser_id,extraction_fingerprint
)
update public.policy_intake_ai_processing_queue q
set state='exception',exception_codes=array['booking_review_required']::text[],
    last_error_code='uiic_canonical_product_admission_pending',updated_at=now()
from acked a
where q.intake_id=a.intake_id and q.document_id=a.document_id
  and q.parser_id=a.parser_id and q.extraction_fingerprint=a.extraction_fingerprint
  and q.state='unsupported';
