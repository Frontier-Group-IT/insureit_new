-- A competing newer open Intake, without the canonical duplicate marker,
-- still excludes an otherwise exact-source retry.
set role service_role;
do $blocked$
declare n integer;
begin
 select count(*) into n from public.claim_ai_auto_booking_icici_od_http502_retry_v1(
 '33333333-3333-4333-8333-333333333333'::uuid,1);
 if n<>0 then raise exception 'unclassified_peer_must_block_retry'; end if;
end $blocked$;
reset role;
-- The later duplicate has been confirmed via the shared queue state.
update public.policy_intake_ai_processing_queue set state='duplicate',
 exception_codes=array['duplicate_policy']::text[]
where intake_id=(select id from public.policy_intake_requests
 where intake_number='PIR-261202-C5CCC9');
set role service_role;
do $allowed$
declare n integer; v_id uuid; v_doc uuid;
begin
 select count(*) into n from public.claim_ai_auto_booking_icici_od_http502_retry_v1(
 '33333333-3333-4333-8333-333333333333'::uuid,1);
 if n<>1 then raise exception 'exact_single_claim_expected'; end if;
 select count(*) into n from public.claim_ai_auto_booking_icici_od_http502_retry_v1(
 '33333333-3333-4333-8333-333333333333'::uuid,1);
 if n<>0 then raise exception 'claimed_twice'; end if;
 select r.intake_id,r.document_id into v_id,v_doc
 from public.policy_intake_ai_icici_od_http502_recovery r;
 if (select intake_number from public.policy_intake_requests where id=v_id)
 <>'PIR-261202-083DC5' then raise exception 'wrong_intake_claimed';end if;
 if public.finish_ai_auto_booking_icici_od_http502_retry_v1(
    v_id,v_doc,repeat('a',64),'review_required',null,'extraction_review') is not true
 then raise exception 'finisher_failed'; end if;
 if public.finish_ai_auto_booking_icici_od_http502_retry_v1(
    v_id,v_doc,repeat('a',64),'review_required',null,'extraction_review') is not false
 then raise exception 'finisher_must_be_once_only'; end if;
end $allowed$;
reset role;
do $verify$
begin
 if (select count(*) from public.policy_intake_ai_icici_od_http502_recovery
   where state='review_required' and failure_code='extraction_review')<>1
 then raise exception 'terminal_ledger_missing';end if;
 if (select count(*) from public.policy_intake_ai_canonical_recovery_attempts
   where state='review_required' and failure_code='canonical_booking_review')<>5
 then raise exception 'first_recovery_modified';end if;
 if (select count(*) from public.policy_intake_ai_icici_od_second_stage_attempts
   where failure_code='extraction_review' and state='review_required')<>1
 then raise exception 'second_stage_modified';end if;
 if (select count(*) from public.policies)<>1 then raise exception 'claim_booked_policy';end if;
end $verify$;
select '083DC5 one-time retry, current source and immutable ledgers PASS' as result;
