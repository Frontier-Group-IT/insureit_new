-- Synthetic, isolated second-stage fixture on top of first-recovery fixtures.
-- Supabase's real service_role has BYPASSRLS; the disposable role must match
-- it for an accurate permission test (never grant this to anon/authenticated).
alter role service_role bypassrls;
-- First-stage claims are permanently terminal; deliberately do not update them
-- from service_role in the test.
insert into public.policy_intake_ai_canonical_recovery_attempts
(intake_id,operator_profile_id,document_id,extraction_fingerprint,
 recovery_reason,state,finished_at,policy_id,failure_code)
select a.intake_id,a.operator_profile_id,a.document_id,a.extraction_fingerprint,
 'canonical_claim_authorization_fix','review_required',now(),null,
 'canonical_booking_review'
from public.policy_intake_ai_auto_booking_attempts a;
