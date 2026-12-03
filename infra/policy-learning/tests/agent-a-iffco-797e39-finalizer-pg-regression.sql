\set ON_ERROR_STOP on
-- Every negative is a real database transaction rolled back on a disposable PG16.
-- The REAL production-finalizer body is exercised, but the lower
-- onboard_motor_policy_commercial_status_v2 is a clearly marked fixture stub.
-- The service actor has no intake reviewer assignment or active old claim.
set role service_role;
do $$declare e text;begin
 begin
  perform public.finalize_policy_intake_motor_v1(
   '11111111-1111-4111-8111-111111111111',
   '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',1);
  raise exception 'unclaimed finalizer incorrectly succeeded';
 exception when others then
  if SQLERRM='unclaimed finalizer incorrectly succeeded' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
reset role;

-- Acquire the one-time authorization, then exercise negative finalizations.
set role service_role;
do $$declare v_id uuid;begin
 v_id:=public.claim_ai_iffco_797e39_recovery_v1('44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1);
 if v_id is distinct from '11111111-1111-4111-8111-111111111111'::uuid
 then raise exception 'IFFCO positive claim missing';end if;
end$$;
reset role;

do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
  '{"meta":{"requestedBy":"55555555-5555-4555-8555-555555555555"}}',1);
  raise exception 'wrong actor allowed';
 exception when others then
  if SQLERRM='wrong actor allowed' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;

do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
  '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',2);
  raise exception 'stale revision allowed';
 exception when others then
  if SQLERRM='stale revision allowed' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;

-- Only real current-document/payload mismatches allowed to cause rollback.
begin;
update public.policy_intake_documents set is_current=false;
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
  '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',1);
  raise exception 'document drift allowed';
 exception when others then
  if SQLERRM='document drift allowed' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
rollback;

-- The new failure finisher may only terminally classify an uncommitted claim;
-- rejected/uncertain cannot become booked through this endpoint.
begin;
set local role service_role;
do $$declare finished boolean;begin
 if public.finish_ai_iffco_797e39_recovery_v1(
 '11111111-1111-4111-8111-111111111111',
 '55555555-5555-4555-8555-555555555555',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),
 'review_required','canonical_booking_review')
 then raise exception 'wrong actor finished IFFCO recovery';end if;
 finished:=public.finish_ai_iffco_797e39_recovery_v1(
 '11111111-1111-4111-8111-111111111111',
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),
 'review_required','canonical_booking_review');
 if not finished then raise exception 'no safe IFFCO failed-claim finish';end if;
 if (select state from public.policy_intake_ai_iffco_797e39_recovery)<>'review_required'
 then raise exception 'failed IFFCO claim state not terminal';end if;
 if (select state from public.policy_intake_ai_auto_booking_attempts)<>'review_required'
 then raise exception 'IFFCO original claim modified';end if;
 if (select count(*) from public.policies)<>0 then
  raise exception 'IFFCO failed finisher booked policy';end if;
end$$;
rollback;

-- A positive booking that traverses real finalizer, synthetic lower financial engine,
-- inserts canonical policy and policy copy, closes intake, deletes draft and ends
-- recovery claim atomically. It must leave old immutable attempt unchanged.
do $$declare result jsonb;begin
 result:=public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
 '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},
   "policy":{"policyNumber":"IFFCO-TEST-001","policyProduct":"Package",
             "odPremium":"4845","tpPremium":"7367","cpaPremium":"330"},
   "customer":{"name":"Synthetic Insured"},
   "vehicle":{"chassisNumber":"SYNTHCHASSIS123"}}',1);
 if result->>'ok'<>'true' then raise exception 'synthetic canonical booking not successful';end if;
 if (select count(*) from public.policies)<>1
 or (select count(*) from public.policy_documents)<>1 then
  raise exception 'policy copy or policy row absent';end if;
 if (select status from public.policy_intake_requests)<>'completed'
 or (select final_policy_id from public.policy_intake_requests) is null then
  raise exception 'intake not completed';end if;
 if (select count(*) from public.policy_intake_onboarding_drafts)<>0 then
  raise exception 'saved draft not finalized';end if;
 if (select state from public.policy_intake_ai_iffco_797e39_recovery)<>'booked'
 or (select policy_id from public.policy_intake_ai_iffco_797e39_recovery)
    is distinct from (select final_policy_id from public.policy_intake_requests) then
  raise exception 'recovery completion not atomic';end if;
 if (select state from public.policy_intake_ai_auto_booking_attempts)<>'review_required'
 or (select policy_id from public.policy_intake_ai_auto_booking_attempts) is not null then
  raise exception 'original immutable claim disturbed';end if;
end$$;
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
  '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',1);
  raise exception 'second booking succeeded';
 exception when others then
  if SQLERRM='second booking succeeded' then raise;end if;
  if SQLERRM not like '%not in review%' then raise;end if;
 end;
end$$;
\echo 'PASS: IFFCO exact current-finalizer SQL transaction through synthetic commercial engine, original immutable and no duplicate'
