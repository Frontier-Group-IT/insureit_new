-- Verify the second matching number is classified, not the original.
update public.policy_intake_ai_processing_queue set state='verified';
do $test$
begin
 if (select state from public.policy_intake_ai_processing_queue
     where intake_id='11111111-1111-4111-8111-111111111111') <> 'verified'
 then raise exception 'original_wrongly_classified'; end if;
 if (select state from public.policy_intake_ai_processing_queue
     where intake_id='22222222-2222-4222-8222-222222222222') <> 'duplicate'
 then raise exception 'newer_same_number_not_classified'; end if;
 if (select state from public.policy_intake_ai_processing_queue
     where intake_id='33333333-3333-4333-8333-333333333333') <> 'duplicate'
 then raise exception 'registered_policy_not_classified'; end if;
 if (select state from public.policy_intake_ai_processing_queue
     where intake_id='44444444-4444-4444-8444-444444444444') <> 'verified'
 then raise exception 'different_policy_wrongly_classified'; end if;
 if (select state from public.policy_intake_ai_processing_queue
     where intake_id='66666666-6666-4666-8666-666666666666') <> 'verified'
 then raise exception 'future_original_without_ocr_should_not_match'; end if;
end $test$;
-- Earlier PDF parses AFTER the newer intake has already been verified.
update public.policy_intake_requests
 set ocr_fields='[{"key":"policy_number","value":"LATE-ABC"}]'::jsonb
 where id='55555555-5555-4555-8555-555555555555';
do $test$
begin
 if (select state from public.policy_intake_ai_processing_queue
     where intake_id='66666666-6666-4666-8666-666666666666') <> 'duplicate'
 then raise exception 'late_original_failed_to_reconcile_newer_verified'; end if;
 if (select state from public.policy_intake_ai_processing_queue
     where intake_id='55555555-5555-4555-8555-555555555555') <> 'verified'
 then raise exception 'late_original_wrongly_rejected'; end if;
end $test$;
-- An OCR-less later Intake is verified before a draft arrives.
insert into public.policy_intake_onboarding_drafts(intake_id,draft_payload)
values('88888888-8888-4888-8888-888888888888','{"policyNo":"DRAFT ABC"}');
do $test$
begin
 if (select state from public.policy_intake_ai_processing_queue
     where intake_id='88888888-8888-4888-8888-888888888888') <> 'duplicate'
 then raise exception 'later_draft_number_not_classified'; end if;
end $test$;
do $test$
begin
 if (select count(*) from public.policy_intake_ai_processing_queue
     where state='duplicate' and exception_codes=array['duplicate_policy']::text[]) <> 4
 then raise exception 'duplicate_exception_marker_not_stored'; end if;
 if (select count(*) from public.policy_intake_requests)<>8
 then raise exception 'duplicate_detection_must_not_delete_intakes'; end if;
end $test$;
select 'Parsed policy number duplicate routing PostgreSQL PASS' as result;
