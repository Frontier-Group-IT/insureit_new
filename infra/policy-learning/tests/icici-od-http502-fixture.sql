-- The second-stage for the exact candidate ended with a deterministic
-- extraction_review. The original and first canonical histories are terminal.
update public.policy_intake_ai_processing_queue set state='verified'
where intake_id=(select id from public.policy_intake_requests
 where intake_number='PIR-261202-083DC5');
update public.policy_intake_requests set created_at='2026-12-02 01:00:00+00'
where intake_number='PIR-261202-083DC5';
update public.policy_intake_requests set created_at='2026-12-02 02:00:00+00'
where intake_number='PIR-261202-C5CCC9';
update public.policy_intake_onboarding_drafts d
set draft_payload=jsonb_set(d.draft_payload,'{policyNo}',to_jsonb('SYNTHETIC-SAME-OD'::text))
from public.policy_intake_requests i where i.id=d.intake_id
 and i.intake_number in ('PIR-261202-083DC5','PIR-261202-C5CCC9');
insert into public.policy_intake_ai_icici_od_second_stage_attempts
(intake_id,operator_profile_id,document_id,extraction_fingerprint,
 state,finished_at,failure_code)
select a.intake_id,a.operator_profile_id,a.document_id,a.extraction_fingerprint,
 'review_required',now(),'extraction_review'
from public.policy_intake_ai_auto_booking_attempts a
join public.policy_intake_requests i on i.id=a.intake_id
where i.intake_number='PIR-261202-083DC5';
