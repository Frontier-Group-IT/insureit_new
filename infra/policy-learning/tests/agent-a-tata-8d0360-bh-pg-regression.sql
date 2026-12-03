\set ON_ERROR_STOP on
-- Real PG fixture, all negative edits rolled back, no production records.
-- A third-stage CAS repair must never bypass a nonterminal, wrong-actor,
-- mismatched-source or prior-booked second-stage Tata BH attempt.
begin;
update public.policy_intake_ai_tata_bh_repair_attempts set state='claimed';
set local role service_role;
do $$begin
 if public.repair_ai_tata_8d0360_bh_draft_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1)
 is not null then raise exception 'nonterminal_second_stage_accepted';end if;
end$$;
rollback;
begin;
update public.policy_intake_ai_tata_bh_repair_attempts set operator_profile_id='55555555-5555-4555-8555-555555555555';
set local role service_role;
do $$begin
 if public.repair_ai_tata_8d0360_bh_draft_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1)
 is not null then raise exception 'second_stage_actor_changed_accepted';end if;
end$$;
rollback;
begin;
update public.policy_intake_ai_tata_bh_repair_attempts set document_id='77777777-7777-4777-8777-777777777777';
set local role service_role;
do $$begin
 if public.repair_ai_tata_8d0360_bh_draft_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1)
 is not null then raise exception 'second_stage_document_changed_accepted';end if;
end$$;
rollback;
begin;
update public.policy_intake_ai_tata_bh_repair_attempts set extraction_fingerprint=repeat('c',64);
set local role service_role;
do $$begin
 if public.repair_ai_tata_8d0360_bh_draft_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1)
 is not null then raise exception 'second_stage_fingerprint_changed_accepted';end if;
end$$;
rollback;
begin;
update public.policy_intake_ai_tata_bh_repair_attempts set failure_code='other_review';
set local role service_role;
do $$begin
 if public.repair_ai_tata_8d0360_bh_draft_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1)
 is not null then raise exception 'second_stage_failure_changed_accepted';end if;
end$$;
rollback;
begin;
update public.policy_intake_ai_tata_bh_repair_attempts set policy_id='99999999-9999-4999-8999-999999999999';
set local role service_role;
do $$begin
 if public.repair_ai_tata_8d0360_bh_draft_v1(
 '44444444-4444-4444-8444-444444444444',
 '22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1)
 is not null then raise exception 'second_stage_already_booked_accepted';end if;
end$$;
rollback;

begin;
update public.policy_intake_documents set is_current=false;
set local role service_role;
do $$begin if public.repair_ai_tata_8d0360_bh_draft_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1) is not null then raise exception 'source drift admitted';end if;end$$;
rollback;
begin;
update public.policy_intake_onboarding_drafts set revision=2;
set local role service_role;
do $$begin if public.repair_ai_tata_8d0360_bh_draft_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1) is not null then raise exception 'stale CAS admitted';end if;end$$;
rollback;
begin;
update public.policy_intake_requests set ocr_fields=jsonb_set(ocr_fields,'{1,value}','"25BH0000T"');
set local role service_role;
do $$begin if public.repair_ai_tata_8d0360_bh_draft_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1) is not null then raise exception 'invalid BH admitted';end if;end$$;
rollback;
begin;
insert into public.policies values('TATATEST001');
set local role service_role;
do $$begin if public.repair_ai_tata_8d0360_bh_draft_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1) is not null then raise exception 'duplicate booking admitted';end if;end$$;
rollback;
begin;
insert into public.vehicles values('25BH1812T');
set local role service_role;
do $$begin if public.repair_ai_tata_8d0360_bh_draft_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1) is not null then raise exception 'registered vehicle owner conflict admitted';end if;end$$;
rollback;
begin;
update public.policy_intake_onboarding_drafts set draft_payload=jsonb_set(draft_payload,'{issuanceDate}','"2026-12-16"');
set local role service_role;
do $$begin if public.repair_ai_tata_8d0360_bh_draft_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1) is not null then raise exception 'issuance altered';end if;end$$;
rollback;
begin;
update public.policy_intake_ai_processing_queue set extraction_fingerprint=repeat('c',64);
set local role service_role;
do $$begin if public.repair_ai_tata_8d0360_bh_draft_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1) is not null then raise exception 'fingerprint drift admitted';end if;end$$;
rollback;
-- Positive source-preserving BH repair, revision CAS, issuance, once-only claim.
set role service_role;
do $$declare rev integer;rid uuid;again uuid;begin
 rev:=public.repair_ai_tata_8d0360_bh_draft_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1);
 if rev<>2 then raise exception 'BH repair did not CAS revision';end if;
 if (select draft_payload->>'registrationNo' from public.policy_intake_onboarding_drafts)<>'25BH1812T' then raise exception 'BH plate lost';end if;
 if (select draft_payload->>'issuanceDate' from public.policy_intake_onboarding_drafts)<>'2026-11-30' then raise exception 'signing issue date overwritten';end if;
 if public.repair_ai_tata_8d0360_bh_draft_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1) is not null then raise exception 'second repair admitted';end if;
 if public.claim_ai_tata_8d0360_bh_recovery_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),1) is not null then raise exception 'old revision claim admitted';end if;
 rid:=public.claim_ai_tata_8d0360_bh_recovery_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),2);
 if rid is distinct from '11111111-1111-4111-8111-111111111111'::uuid then raise exception 'positive claim failed';end if;
 again:=public.claim_ai_tata_8d0360_bh_recovery_v1('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),repeat('b',64),2);
 if again is not null then raise exception 'double claim admitted';end if;
 if (select count(*) from public.policy_intake_ai_tata_8d0360_bh_recovery)<>1 then raise exception 'claim count incorrect';end if;
 if (select state from public.policy_intake_ai_auto_booking_attempts)<>'review_required' then raise exception 'original terminal mutated';end if;
 if (select count(*) from public.policies)<>0 then raise exception 'policy unexpectedly booked';end if;
end$$;
reset role;
\echo 'PASS: Tata real PostgreSQL BH original-source CAS, date preservation, 7 negative tests and once-only claim'
