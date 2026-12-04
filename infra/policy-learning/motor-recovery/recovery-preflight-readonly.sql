-- INSUREIT Motor Recovery: READ-ONLY snapshot, no retries, no booking.
-- Run against production before and after each individually approved recovery.
-- Output deliberately excludes personal fields, phone, PDF URLs and customer name.
-- Do not use as authorization to book a policy.

with scope(suffix) as (values
 ('4A0A08'),('8D0360'),('C18AE5'),('075015'),('90CD57'),
 ('D95E82'),('083DC5'),('148AAF'),('797E39'),('BC71C0'),
 ('0801B5'),('EF9191'),('A76C08'),('8E1C54'),('265C52'),
 ('323CB7'),('D9D0E4'),('870A0B'),('2A31F2'),('8D97D4'),
 ('53C0E4'),('9A7F7D'),('41FF80')
)
select i.intake_number,i.policy_type,i.processing_lane,i.status,
       (i.final_policy_id is not null) as finalized,
       q.state as queue_state,q.parser_id,q.checks_passed,q.attempts,
       q.last_error_code,q.exception_codes,q.document_id,
       (select count(*) from public.policy_intake_ai_auto_booking_attempts a
         where a.intake_id=i.id) as auto_booking_attempts,
       (select count(*) from public.policy_intake_ai_canonical_recovery_attempts c
         where c.intake_id=i.id) as canonical_recovery_attempts
from scope s join public.policy_intake_requests i
  on right(i.intake_number,6)=s.suffix
left join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
order by i.policy_type,i.intake_number;

-- Non-Motor manual exclusion MUST remain unchanged across Motor work:
select intake_number,policy_type,processing_lane,
       (final_policy_id is not null) as manually_finalized
from public.policy_intake_requests
where right(intake_number,6) in ('9A7F7D','41FF80')
order by intake_number;

-- Every diagnostic replay is one document-bound, auditable row.
-- This table exists only AFTER the reviewed migration is deployed.
-- select intake_id,document_id,prior_attempts,prior_code,reason,queued_at
-- from public.policy_intake_ai_motor_worker_diagnostic_replays
-- order by queued_at desc limit 20;
