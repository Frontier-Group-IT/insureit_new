\set ON_ERROR_STOP on
insert into public.profiles values ('00000000-0000-4000-8000-000000000001','it_super_user',true);
insert into public.customers(id,contact_name,phone) values ('00000000-0000-4000-8000-000000000002','Synthetic Customer','9876543210');
insert into public.insurance_companies values ('00000000-0000-4000-8000-000000000003','IFFCO Tokio General Insurance',true);
insert into public.employees values ('00000000-0000-4000-8000-000000000004','Synthetic RM','Sales','active');
insert into public.intermediaries values ('00000000-0000-4000-8000-000000000005','partner','SYNTH','Synthetic Partner','active',null);
-- Only the two real intake references identify routing; all other values synthetic.
insert into public.policy_intake_requests(id,intake_number,submitted_by_profile_id,lead_source_id,lead_source_type,lead_source_name,lead_source_code,customer_mobile,storage_path,file_name,mime_type,policy_type)
select ('00000000-0000-4000-8000-00000000001'||n)::uuid,case n when '1' then 'PIR-261202-41FF80' else 'PIR-261202-9A7F7D' end,
 '00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000005','partner','Synthetic Partner','SYNTH','9876543210','synthetic/'||n||'.pdf',n||'.pdf','application/pdf','non_motor'
from (values('1'),('2')) v(n);
insert into public.policy_intake_documents(id,intake_id,source_kind,storage_path,file_name,mime_type,file_size)
select ('00000000-0000-4000-8000-00000000002'||n)::uuid,('00000000-0000-4000-8000-00000000001'||n)::uuid,'original','synthetic/'||n||'.pdf',n||'.pdf','application/pdf',1024 from (values('1'),('2')) v(n);
insert into public.policy_intake_ai_processing_queue(intake_id,document_id,state,parser_id,extraction_fingerprint)
select intake_id,id,'verified','synthetic_fixture',repeat('a',64) from public.policy_intake_documents;
-- Synthetic fixture drives the restricted server certification RPC, never direct table INSERT.
set role service_role;
select public.certify_agent_d_nonmotor_source_v1(
 q.intake_id,q.document_id,q.extraction_fingerprint,repeat('b',64),q.parser_id,q.parser_revision,'00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','SYNTH-'||i.intake_number,
case when i.intake_number like '%41FF80' then 'iffco_cpm' else 'iffco_flexi' end,'Synthetic Customer',
(now() at time zone 'Asia/Kolkata')::date,'verified_printed_issue_date',(now() at time zone 'Asia/Kolkata')::date,(now() at time zone 'Asia/Kolkata')::date+365,10000000,case when i.intake_number like '%41FF80' then 1483000 else 81649 end,case when i.intake_number like '%41FF80' then 266940 else 14697 end,case when i.intake_number like '%41FF80' then 0 else -46 end,case when i.intake_number like '%41FF80' then 1749940 else 96300 end,
case when i.intake_number like '%41FF80' then '{"machineType":"Excavator","equipmentModel":"SYNTH","equipmentSerial":"SYNTH123","riskLocation":"Fixture site"}'::jsonb else '{"riskPremises":"Synthetic property","occupancy":"Factory","riskLocation":"Fixture site"}'::jsonb end,
'{"fixture":"synthetic, not source-certified original"}'::jsonb)
from public.policy_intake_ai_processing_queue q join public.policy_intake_requests i on i.id=q.intake_id;
reset role;
-- Source inputs are snapshotted only inside this disposable fixture; production
-- code cannot invoke this synthetic helper. The real web producer supplies
-- these values only after current private PDF/n8n/actor/master verification.
create table public.agent_d_fixture_source as
 select * from public.agent_d_nonmotor_certified_source;
grant select on public.agent_d_fixture_source to service_role;
create function public.agent_d_fixture_book(k uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fixture$
declare e public.agent_d_fixture_source%rowtype;
begin
 select * into e from public.agent_d_fixture_source where intake_id=k;
 if not found then raise exception 'fixture_source_not_found';end if;
 return public.certify_and_finalize_agent_d_nonmotor_v1(
 e.intake_id,e.document_id,e.extraction_fingerprint,e.pdf_sha256,
 e.parser_id,e.parser_revision,e.operator_profile_id,e.customer_id,
 e.insurer_id,e.policy_number,e.product_key,e.insured_name,
 e.issuance_date,e.issuance_provenance,e.start_date,e.end_date,
 e.sum_insured_paise,e.net_paise,e.igst_paise,e.rounding_paise,
 e.gross_paise,e.risk,e.source_evidence);
end $fixture$;
revoke all on function public.agent_d_fixture_book(uuid) from public,anon,authenticated;
grant execute on function public.agent_d_fixture_book(uuid) to service_role;
-- Exercise the new exact Non-Motor unsupported→verified queue transition
-- inside the SAME source-backed booking RPC, not any separate queue write.
-- This fixture has no real n8n execution and must never be described as one.
update public.policy_intake_ai_processing_queue
set state='unsupported',exception_codes=array['unsupported_layout']::text[],
    parser_id=null,extraction_fingerprint=null
where intake_id='00000000-0000-4000-8000-000000000012';
do $unverified_original$ begin
 begin
   perform public.agent_d_fixture_book('00000000-0000-4000-8000-000000000012');
   raise exception 'unsupported_unattested_source_booked';
 exception when others then
   if sqlerrm<>'original_n8n_source_admission_missing' then raise;end if;
 end;
 if exists(select 1 from public.agent_d_nonmotor_certified_source
           where intake_id='00000000-0000-4000-8000-000000000012')
    or exists(select 1 from public.policies)
    or exists(select 1 from public.policy_intake_ai_auto_booking_attempts)
    or exists(select 1 from public.policy_intake_ai_processing_queue
       where intake_id='00000000-0000-4000-8000-000000000012' and state='verified')
 then raise exception 'invalid_original_proof_created_side_effect';end if;
end $unverified_original$;
update public.agent_d_fixture_source
 set source_evidence=source_evidence||jsonb_build_object(
   'agentDOriginalN8nProof',jsonb_build_object(
    'contract','insureit-agent-d-original-pdf-v1',
    'workflowId','Oum88IdV3q25yJwW',
    'documentId','00000000-0000-4000-8000-000000000022',
    'originalPdfSha256',repeat('b',64),
    'extractionFingerprint',repeat('a',64),
    'parserId','synthetic_fixture','parserRevision','bridge-v1',
    'executionId','999999999'))
 where intake_id='00000000-0000-4000-8000-000000000012';
-- Actual Flexi source totals: 816.49 + 146.97 - 0.46 = 963.00.
-- Explicit signed adjustment survives as evidence and is never inferred by SQL.
do $assert_rounding$ begin
 if (select count(*) from public.agent_d_nonmotor_certified_source where product_key='iffco_flexi'
     and net_paise=81649 and igst_paise=14697 and rounding_paise=-46 and gross_paise=96300)<>1
 then raise exception 'flexi_source_amounts_missing';end if;
 begin
  update public.agent_d_nonmotor_certified_source set rounding_paise=0 where product_key='iffco_flexi';
  raise exception 'unexpected_rounding_acceptance';
 exception when check_violation then null; end;
 begin
  update public.agent_d_nonmotor_certified_source set gross_paise=96301 where product_key='iffco_flexi';
  raise exception 'unexpected_gross_acceptance';
 exception when check_violation then null; end;
 begin
  update public.agent_d_nonmotor_certified_source set rounding_paise=-51,gross_paise=96295 where product_key='iffco_flexi';
  raise exception 'unexpected_oversized_rounding_acceptance';
 exception when check_violation then null; end;
end $assert_rounding$;
-- Role cannot call or forge evidence.
do $$begin
 if has_function_privilege('authenticated','public.finalize_agent_d_nonmotor_v1(uuid)','EXECUTE') or has_function_privilege('authenticated','public.certify_and_finalize_agent_d_nonmotor_v1(uuid,uuid,text,text,text,text,uuid,uuid,uuid,text,text,text,date,text,date,date,bigint,bigint,bigint,bigint,bigint,jsonb,jsonb)','EXECUTE') or has_table_privilege('authenticated','public.agent_d_nonmotor_certified_source','INSERT') or has_table_privilege('service_role','public.agent_d_nonmotor_certified_source','INSERT') then raise exception 'unsafe_grants';end if;
end$$;
-- Rejection: current queue mismatch, owner conflict, unauthorized role and duplicate.
do $$declare k uuid:='00000000-0000-4000-8000-000000000011';begin
 update public.policy_intake_ai_processing_queue set extraction_fingerprint=repeat('c',64) where intake_id=k;
 begin perform public.finalize_agent_d_nonmotor_v1(k);raise exception 'unexpected_success';exception when others then if sqlerrm<>'queue_source_mismatch' then raise;end if;end;
 update public.policy_intake_ai_processing_queue set extraction_fingerprint=repeat('a',64) where intake_id=k;
 update public.customers set phone='9876543211';
 begin perform public.finalize_agent_d_nonmotor_v1(k);raise exception 'unexpected_success';exception when others then if sqlerrm<>'customer_identity_conflict' then raise;end if;end;
 update public.customers set phone='9876543210';
 update public.profiles set is_active=false;
 begin perform public.finalize_agent_d_nonmotor_v1(k);raise exception 'unexpected_success';exception when others then if sqlerrm<>'operator_not_authorized' then raise;end if;end;
 update public.profiles set is_active=true;
 if exists(select 1 from public.policies) or exists(select 1 from public.policy_intake_ai_auto_booking_attempts) then raise exception 'rejection_side_effect';end if;
end$$;
-- Assigned RM remains strictly authenticated if supplied; then restore
-- the genuine no-assignment partner shape for positive transactions.
do $rm_guard$ begin
 update public.intermediaries set associate_employee_id='00000000-0000-4000-8000-000000000004';
 update public.agent_d_nonmotor_certified_source set rm_employee_id='00000000-0000-4000-8000-000000000004';
 update public.employees set employment_status='inactive';
 begin
  perform public.finalize_agent_d_nonmotor_v1('00000000-0000-4000-8000-000000000011');
  raise exception 'unexpected_inactive_rm_acceptance';
 exception when others then if sqlerrm<>'rm_not_active' then raise;end if;end;
 update public.employees set employment_status='active';
 update public.intermediaries set associate_employee_id=null;
 update public.agent_d_nonmotor_certified_source set rm_employee_id=null;
end $rm_guard$;
-- Force both positive paths through the new SINGLE RPC, not an already
-- certified row. This also proves late failure reverts source certification.
delete from public.agent_d_nonmotor_certified_source;
-- Inject a late failure after policy/financial rows are inserted.
create function public.fixture_reject_document() returns trigger language plpgsql as $$begin raise exception 'fixture_document_failure';end$$;
create trigger fixture_reject_document before insert on public.policy_documents for each row execute function public.fixture_reject_document();
do $$begin
 begin perform public.agent_d_fixture_book('00000000-0000-4000-8000-000000000011');raise exception 'unexpected_success';exception when others then if sqlerrm<>'fixture_document_failure' then raise;end if;end;
 if exists(select 1 from public.agent_d_nonmotor_certified_source) or exists(select 1 from public.policies) or exists(select 1 from public.non_motor_policy_details) or exists(select 1 from public.policy_premium_details) or exists(select 1 from public.policy_payin_details) or exists(select 1 from public.policy_payin_bills) or exists(select 1 from public.policy_intermediary_payouts) or exists(select 1 from public.policy_intake_ai_auto_booking_attempts) or exists(select 1 from public.policy_intake_requests where final_policy_id is not null or status='completed') then raise exception 'rollback_failed';end if;
end$$;
drop trigger fixture_reject_document on public.policy_documents;
-- First actual canonical-register transaction.
set role service_role;
select public.agent_d_fixture_book('00000000-0000-4000-8000-000000000011');
reset role;
do $$begin
 if (select count(*) from public.policies where business_line='Non Motor' and vehicle_id is null and policy_type='Engineering' and premium_amount=17499.40 and rm_name is null)<>1 or
 (select count(*) from public.policy_premium_details where net_premium=14830 and gst_amount=2669.40 and gross_premium=17499.40 and cpa_opted=false)<>1 or
 (select count(*) from public.policy_intake_ai_auto_booking_attempts where state='booked')<>1 or
 (select count(*) from public.policy_documents where source_intake_document_id is not null)<>1 or
 (select count(*) from public.policy_intake_requests where status='completed' and final_policy_id is not null)<>1 then raise exception 'positive_assertion_failed';end if;
 begin perform public.finalize_agent_d_nonmotor_v1('00000000-0000-4000-8000-000000000011');raise exception 'unexpected_success';exception when others then if sqlerrm<>'intake_not_eligible' then raise;end if;end;
end$$;
-- second product is booked in two concurrent sessions by CI shell.
