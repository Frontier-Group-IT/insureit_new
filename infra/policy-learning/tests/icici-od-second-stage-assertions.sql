do $security$
begin
 if has_function_privilege('anon',
    'public.claim_ai_auto_booking_icici_od_second_stage_v1(uuid,integer)','EXECUTE')
 or has_function_privilege('authenticated',
    'public.claim_ai_auto_booking_icici_od_second_stage_v1(uuid,integer)','EXECUTE')
 then raise exception 'ordinary_roles_must_not_claim'; end if;
 if not has_function_privilege('service_role',
    'public.claim_ai_auto_booking_icici_od_second_stage_v1(uuid,integer)','EXECUTE')
 then raise exception 'service_role_claim_not_granted'; end if;
 if has_table_privilege('anon','public.policy_intake_ai_icici_od_second_stage_attempts','SELECT')
 or has_table_privilege('authenticated','public.policy_intake_ai_icici_od_second_stage_attempts','INSERT')
 then raise exception 'ordinary_roles_must_not_read_or_insert'; end if;
end $security$;

-- Synthetic negative: terminal-first claim was not deterministic.
update public.policy_intake_ai_canonical_recovery_attempts
 set state='uncertain' where intake_id=(
 select id from public.policy_intake_requests where intake_number='PIR-261202-C5CCC9');
set role service_role;
do $negative$
declare total integer;
begin
 select count(*) into total from public.claim_ai_auto_booking_icici_od_second_stage_v1(
  '33333333-3333-4333-8333-333333333333'::uuid,1);
 if total<>0 then raise exception 'uncertain_previous_attempt_must_exclude_claim'; end if;
end $negative$;
reset role;
update public.policy_intake_ai_canonical_recovery_attempts
 set state='review_required' where intake_id=(
 select id from public.policy_intake_requests where intake_number='PIR-261202-C5CCC9');

-- Synthetic duplicate-open-intake negative: an unrelated second Intake with
-- the same normalized policy number makes the original case ineligible.
insert into public.policy_intake_requests
(id,intake_number,processing_lane,policy_type,status,storage_bucket,storage_path)
values ('44444444-4444-4444-8444-444444444444','PIR-SYNTHETIC-PEER',
        'manual','motor','in_review','synthetic','peer');
insert into public.policy_intake_onboarding_drafts(intake_id,revision,draft_payload)
select '44444444-4444-4444-8444-444444444444'::uuid,1,d.draft_payload
from public.policy_intake_onboarding_drafts d
join public.policy_intake_requests i on i.id=d.intake_id
where i.intake_number='PIR-261202-C5CCC9';
set role service_role;
do $peer$
declare total integer;
begin
 select count(*) into total from public.claim_ai_auto_booking_icici_od_second_stage_v1(
   '33333333-3333-4333-8333-333333333333'::uuid,1);
 if total<>0 then raise exception 'competing_open_policy_number_must_block_claim'; end if;
end $peer$;
reset role;
-- Cleanup applies only to the disposable synthetic fixture, not production.
delete from public.policy_intake_onboarding_drafts
 where intake_id='44444444-4444-4444-8444-444444444444';
delete from public.policy_intake_requests
 where id='44444444-4444-4444-8444-444444444444';

-- Synthetic positive: only C5CCC9 has the correct PDF, parser, no duplicate,
-- original terminal review and first terminal review.
set role service_role;
do $claim$
declare total integer;
begin
 select count(*) into total from public.claim_ai_auto_booking_icici_od_second_stage_v1(
  '33333333-3333-4333-8333-333333333333'::uuid,1);
 if total<>1 then raise exception 'expected_exactly_one_claim_got_%',total; end if;
 select count(*) into total from public.claim_ai_auto_booking_icici_od_second_stage_v1(
  '33333333-3333-4333-8333-333333333333'::uuid,1);
 if total<>0 then raise exception 'must_never_claim_twice'; end if;
 if public.finish_ai_auto_booking_icici_od_second_stage_v1(
  (select id from public.policy_intake_requests where intake_number='PIR-261202-C5CCC9'),
  (select document_id from public.policy_intake_ai_processing_queue
   where intake_id=(select id from public.policy_intake_requests
   where intake_number='PIR-261202-C5CCC9')),
  repeat('a',64),'review_required',null,'canonical_booking_review') is not true
 then raise exception 'terminal_finish_missing'; end if;
 if public.finish_ai_auto_booking_icici_od_second_stage_v1(
  (select id from public.policy_intake_requests where intake_number='PIR-261202-C5CCC9'),
  (select document_id from public.policy_intake_ai_processing_queue
   where intake_id=(select id from public.policy_intake_requests
   where intake_number='PIR-261202-C5CCC9')),
  repeat('a',64),'review_required',null,'canonical_booking_review') is not false
 then raise exception 'finish_must_be_once_only'; end if;
end $claim$;
reset role;
do $verify$
declare total integer;
begin
 select count(*) into total from public.policy_intake_ai_icici_od_second_stage_attempts
  where state='review_required' and finished_at is not null
   and failure_code='canonical_booking_review' and policy_id is null;
 if total<>1 then raise exception 'exactly_one_terminal_second_stage'; end if;
 select count(*) into total from public.policy_intake_ai_auto_booking_attempts
  where state='review_required' and policy_id is null;
 if total<>5 then raise exception 'original_history_must_remain_unchanged'; end if;
 select count(*) into total from public.policy_intake_ai_canonical_recovery_attempts
  where state='review_required' and policy_id is null;
 if total<>5 then raise exception 'first_recovery_history_must_remain_unchanged'; end if;
 select count(*) into total from public.policies;
 if total<>1 then raise exception 'claim_and_finish_must_not_book_any_policy'; end if;
end $verify$;
select 'ICICI OD second-stage synthetic PostgreSQL positive, exclusions, roles, idempotency PASS' as result;
