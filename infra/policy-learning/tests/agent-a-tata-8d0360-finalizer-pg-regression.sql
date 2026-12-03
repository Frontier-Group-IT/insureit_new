\set ON_ERROR_STOP on
-- Actual production finalizer SQL body is used here with isolated synthetic
-- lower commercial engine. This proves atomic finalizer+draft-CAS+ledger wiring,
-- NOT the production customer/commercial engine.
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
    '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',1);
  raise exception 'unclaimed Tata finalizer allowed';
 exception when others then
  if SQLERRM='unclaimed Tata finalizer allowed' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;

-- Repair is one-time and changes ONLY verified BH registration; preserves issue date.
set role service_role;
do $$declare v_revision integer;v_intake uuid;begin
 v_revision:=public.repair_ai_tata_8d0360_bh_draft_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1);
 if v_revision<>2 then raise exception 'Tata source BH repair CAS not applied';end if;
 if (select draft_payload->>'registrationNo' from public.policy_intake_onboarding_drafts)<>'25BH1812T'
 or (select draft_payload->>'issuanceDate' from public.policy_intake_onboarding_drafts)<>'2026-11-30'
 then raise exception 'source BH/issuance corrupt';end if;
 v_intake:=public.claim_ai_tata_8d0360_bh_recovery_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),2);
 if v_intake is distinct from '11111111-1111-4111-8111-111111111111'::uuid
 then raise exception 'new independent Tata recovery claim denied';end if;
end$$;
reset role;

-- Actor, CAS, doc and revised-source financial negatives. Every failed
-- finalization rolls back its SQL transaction and does not consume the claim.
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
  '{"meta":{"requestedBy":"55555555-5555-4555-8555-555555555555"}}',2);
  raise exception 'Tata wrong actor allowed';
 exception when others then
  if SQLERRM='Tata wrong actor allowed' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
  '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',1);
  raise exception 'Tata old draft revision allowed';
 exception when others then
  if SQLERRM='Tata old draft revision allowed' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
begin;
update public.policy_intake_documents set is_current=false;
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
  '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',2);
  raise exception 'Tata source document drift allowed';
 exception when others then
  if SQLERRM='Tata source document drift allowed' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
end$$;
rollback;
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
  '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},
  "policy":{"policyNumber":"TATA-TEST-001","policyProduct":"SAOD",
  "odPremium":"999","tpPremium":"0","cpaPremium":"0"},
  "customer":{"name":"Synthetic Customer"},
  "vehicle":{"chassisNumber":"SYNTH123456789","registrationNumber":"25BH1812T"}}',2);
  raise exception 'Tata wrong financials booked';
 exception when others then
  if SQLERRM='Tata wrong financials booked' then raise;end if;
  if SQLERRM not like '%synthetic_canonical_financial_denied%' then raise;end if;
 end;
 if (select count(*) from public.policies)<>0 then
  raise exception 'Tata finance failure committed canonical row';end if;
 if (select state from public.policy_intake_ai_tata_8d0360_bh_recovery)<>'claimed' then
  raise exception 'Tata finance failure consumed claim';end if;
end$$;

-- Terminal failure is a distinct, no-booking transition; wrong actor refused.
begin;
set local role service_role;
do $$declare finished boolean;begin
 if public.finish_ai_tata_8d0360_bh_recovery_v1(
 '11111111-1111-4111-8111-111111111111',
 '55555555-5555-4555-8555-555555555555',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),
 'review_required','canonical_booking_review')
 then raise exception 'wrong actor finished Tata BH recovery';end if;
 finished:=public.finish_ai_tata_8d0360_bh_recovery_v1(
 '11111111-1111-4111-8111-111111111111',
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),
 'review_required','canonical_booking_review');
 if not finished then raise exception 'Tata terminal finish failed';end if;
 if (select state from public.policy_intake_ai_tata_8d0360_bh_recovery)<>'review_required'
 or (select failure_code from public.policy_intake_ai_tata_8d0360_bh_recovery)<>'canonical_booking_review'
 then raise exception 'Tata terminal reason not persisted';end if;
 if (select state from public.policy_intake_ai_auto_booking_attempts)<>'review_required'
 or (select count(*) from public.policies)<>0 then
  raise exception 'Tata original attempt mutated or a policy booked by finisher';end if;
end$$;
rollback;

-- Even after a new claim, a later change in the PREVIOUS terminal stage
-- invalidates the finalizer; no new canonical policy can be committed.
begin;
update public.policy_intake_ai_tata_bh_repair_attempts set
 extraction_fingerprint=repeat('b',64);
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
  '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',2);
  raise exception 'prior Tata fingerprint drift allowed finalization';
 exception when others then
  if SQLERRM='prior Tata fingerprint drift allowed finalization' then raise;end if;
  if SQLERRM not like '%active verified automation claim%' then raise;end if;
 end;
 if (select count(*) from public.policies)<>0 then
  raise exception 'prior Tata drift committed policy';end if;
end$$;
rollback;
-- Success: real finalizer writes canonical policy, document and completed Intake,
-- deletes repaired draft, closes only the distinct new claim; original terminal
-- attempt is unchanged. Lower canonical transaction is a synthetic fixture.
do $$declare v_result jsonb;begin
 v_result:=public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
 '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"},
 "policy":{"policyNumber":"TATA-TEST-001","policyProduct":"SAOD",
 "odPremium":"1000","tpPremium":"0","cpaPremium":"0"},
 "customer":{"name":"Synthetic Customer"},
 "vehicle":{"chassisNumber":"SYNTH123456789","registrationNumber":"25BH1812T"}}',2);
 if v_result->>'ok'<>'true' then raise exception 'Tata synthetic finalizer result not successful';end if;
 if (select count(*) from public.policies)<>1 or
 (select count(*) from public.policy_documents)<>1 then raise exception 'Tata policy/doc missing';end if;
 if (select status from public.policy_intake_requests)<>'completed' or
 (select final_policy_id from public.policy_intake_requests) is null then
  raise exception 'Tata intake not completed';end if;
 if (select count(*) from public.policy_intake_onboarding_drafts)<>0 then
  raise exception 'Tata repaired draft not finalized';end if;
 if (select state from public.policy_intake_ai_tata_8d0360_bh_recovery)<>'booked'
 or (select policy_id from public.policy_intake_ai_tata_8d0360_bh_recovery)
 is distinct from (select final_policy_id from public.policy_intake_requests)
 then raise exception 'Tata new claim not atomically completed';end if;
 if (select state from public.policy_intake_ai_auto_booking_attempts)<>'review_required'
 or (select policy_id from public.policy_intake_ai_auto_booking_attempts) is not null then
  raise exception 'Tata immutable original attempt altered';end if;
 if (select state from public.policy_intake_ai_tata_bh_repair_attempts)<>'review_required'
 or (select failure_code from public.policy_intake_ai_tata_bh_repair_attempts)<>'extraction_review'
 or (select policy_id from public.policy_intake_ai_tata_bh_repair_attempts) is not null
 then raise exception 'Tata second-stage terminal attempt altered';end if;
 if (select original_issuance_date from public.policy_intake_ai_tata_8d0360_bh_repairs)<>'2026-11-30'
 then raise exception 'original signature issuance date missing';end if;
end$$;
do $$begin
 begin
  perform public.finalize_policy_intake_motor_v1('11111111-1111-4111-8111-111111111111',
    '{"meta":{"requestedBy":"44444444-4444-4444-8444-444444444444"}}',2);
  raise exception 'Tata duplicate finalizer admitted';
 exception when others then
  if SQLERRM='Tata duplicate finalizer admitted' then raise;end if;
  if SQLERRM not like '%not in review%' then raise;end if;
 end;
end$$;
\echo 'PASS: Tata actual Motor finalizer atomic transaction with repaired BH draft, source issue date, immutable original, synthetic lower booking'
