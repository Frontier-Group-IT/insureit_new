-- The SQL function can never be executed by an ordinary authenticated client.
do $check$
begin
 if has_function_privilege('anon',
      'public.claim_ai_auto_booking_icici_od_once_v1(uuid,integer)','EXECUTE') then
   raise exception 'anon_must_not_execute_claim';
 end if;
 if has_function_privilege('authenticated',
      'public.claim_ai_auto_booking_icici_od_once_v1(uuid,integer)','EXECUTE') then
   raise exception 'authenticated_must_not_execute_claim';
 end if;
 if not has_function_privilege('service_role',
      'public.claim_ai_auto_booking_icici_od_once_v1(uuid,integer)','EXECUTE') then
   raise exception 'service_role_should_execute_claim';
 end if;
end $check$;
set role service_role;
do $test$
declare n integer;
begin
 select count(*) into n
 from public.claim_ai_auto_booking_icici_od_once_v1(
   '33333333-3333-4333-8333-333333333333'::uuid,2);
 if n<>1 then raise exception 'expected_only_one_strictly_eligible_claim_got_%',n; end if;
 select count(*) into n
 from public.claim_ai_auto_booking_icici_od_once_v1(
   '33333333-3333-4333-8333-333333333333'::uuid,2);
 if n<>0 then raise exception 'same_case_must_not_be_claimed_twice'; end if;
end $test$;
reset role;
do $verify$
declare n integer;
begin
 select count(*) into n from public.policy_intake_ai_canonical_recovery_attempts;
 if n<>1 then raise exception 'one_claim_expected'; end if;
 select count(*) into n from public.policy_intake_ai_canonical_recovery_attempts
 where state='claimed' and policy_id is null
 and recovery_reason='canonical_claim_authorization_fix';
 if n<>1 then raise exception 'one_claim_isolated_recovery_reason_invalid'; end if;
 select count(*) into n from public.policy_intake_ai_auto_booking_attempts
 where state='review_required' and failure_code='canonical_booking_review'
 and policy_id is null;
 if n<>5 then raise exception 'prior_terminal_ledger_must_be_unchanged'; end if;
 select count(*) into n from public.policies;
 if n<>1 then raise exception 'claim_function_must_not_book_any_policy'; end if;
end $verify$;
select 'ICICI OD once-only recovery: synthetic positive, negatives, idempotency, original ledger, service role PASS' as result;
