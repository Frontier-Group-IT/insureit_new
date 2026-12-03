-- Real claim authorization: an unclassified concurrent open intake
-- with the same policy number must still BLOCK the original.
update public.policy_intake_onboarding_drafts
set draft_payload=jsonb_set(draft_payload,'{policyNo}',to_jsonb((
 select d.draft_payload->>'policyNo'
 from public.policy_intake_onboarding_drafts d join public.policy_intake_requests i
 on i.id=d.intake_id where i.intake_number='PIR-261202-C5CCC9'
)))
where intake_id=(select id from public.policy_intake_requests
 where intake_number='PIR-261202-083DC5');
update public.policy_intake_ai_processing_queue set state='verified',exception_codes='{}'
where intake_id=(select id from public.policy_intake_requests
 where intake_number='PIR-261202-083DC5');
set role service_role;
do $blocked$
declare n integer;
begin
 select count(*) into n from public.claim_ai_auto_booking_icici_od_second_stage_v1(
  '33333333-3333-4333-8333-333333333333'::uuid,1);
 if n<>0 then raise exception 'unclassified_peer_must_block_original'; end if;
end $blocked$;
reset role;
-- Only the LATER peer, explicitly classified by the canonical Duplicate queue,
-- ceases to block the FIRST Intake. Itself cannot qualify for verified claim.
update public.policy_intake_ai_processing_queue
set state='duplicate',exception_codes=array['duplicate_policy']::text[]
where intake_id=(select id from public.policy_intake_requests
 where intake_number='PIR-261202-083DC5');
set role service_role;
do $allowed$
declare n integer;
begin
 select count(*) into n from public.claim_ai_auto_booking_icici_od_second_stage_v1(
  '33333333-3333-4333-8333-333333333333'::uuid,1);
 if n<>1 then raise exception 'original_should_claim_when_later_is_confirmed_duplicate'; end if;
 select count(*) into n from public.claim_ai_auto_booking_icici_od_second_stage_v1(
  '33333333-3333-4333-8333-333333333333'::uuid,1);
 if n<>0 then raise exception 'original_claim_must_be_exactly_once'; end if;
end $allowed$;
reset role;
do $checks$
begin
 if (select count(*) from public.policy_intake_ai_icici_od_second_stage_attempts)<>1
 then raise exception 'duplicate_peer_claimed_or_repeat_claim'; end if;
 if (select count(*) from public.policy_intake_ai_canonical_recovery_attempts
     where state='review_required')<>5
 then raise exception 'first_recovery_immutable_history_corrupted'; end if;
end $checks$;
select 'Original recovered only after later duplicate classification PASS' as result;
