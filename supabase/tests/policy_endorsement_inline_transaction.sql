\set ON_ERROR_STOP on
-- Run only in a disposable database. Real feature migrations, synthetic base tables.
create schema auth;
create schema storage;
create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
create function public.partner_app_policy_in_scope(uuid) returns boolean language sql stable as $$select false$$;
create table public.profiles(id uuid primary key,role text,is_active boolean default true);
create table public.customers(id uuid primary key,contact_name text,company_name text,phone text,email text,address text,customer_type text,updated_at timestamptz default '2026-12-01 UTC');
create table public.vehicles(id uuid primary key,customer_id uuid,vehicle_class_code text,vehicle_type text,vehicle_no text,vehicle_no_normalized text,chassis_no text,engine_no text,updated_at timestamptz default '2026-12-01 UTC');
create table public.insurance_companies(id uuid primary key,segment text,is_active boolean);
create table public.policies(
 id uuid primary key,customer_id uuid not null references public.customers(id),vehicle_id uuid references public.vehicles(id),insurance_company_id uuid references public.insurance_companies(id),
 policy_no text,policy_no_normalized text unique,policy_code text,policy_type text,policy_product text,business_line text,issuance_date date,start_date date,end_date date,tp_valid_upto date,cpa_valid_upto date,
 insured_declared_value numeric,premium_amount numeric,calculation_version text,intermediary_type text,intermediary_code text,lead_source text,source_intermediary_id uuid,rm_employee_id uuid,rm_name text,remarks text,updated_at timestamptz default '2026-12-01 UTC'
);
create table public.policy_intake_requests(id uuid primary key,policy_type text,status text,final_policy_id uuid,assigned_to_profile_id uuid,ocr_fields jsonb,storage_bucket text,storage_path text,finalized_by_profile_id uuid,finalized_at timestamptz,attention_reason text);
create table public.policy_intake_documents(id uuid primary key,intake_id uuid references public.policy_intake_requests(id),is_current boolean,storage_bucket text,storage_path text,file_name text,mime_type text,file_size bigint);
create table public.policy_documents(id uuid primary key default gen_random_uuid(),policy_id uuid references public.policies(id),document_type text,file_name text,storage_bucket text,storage_path text,mime_type text,file_size bigint,uploaded_by uuid,source_intake_id uuid,source_intake_document_id uuid,created_at timestamptz default now());
create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
create table public.policy_intake_ai_auto_booking_attempts(intake_id uuid);
create table public.policy_intake_ai_processing_queue(intake_id uuid,state text,exception_codes text[],last_error_code text,retry_after timestamptz,processed_at timestamptz);
create table public.policy_intake_onboarding_drafts(intake_id uuid,draft_payload jsonb);
create function public.ai_intake_normalized_policy_no_v1(jsonb,jsonb) returns text language sql as $$select null::text$$;
create table public.claims(policy_id uuid references public.policies(id));
create table public.accounts_invoice_lines(policy_id uuid references public.policies(id));
create table public.partner_payables(policy_id uuid references public.policies(id));
create table public.policy_payin_bills(policy_id uuid references public.policies(id));
create table public.reconciliation_lines(policy_id uuid references public.policies(id));
create table public.accounting_periods(period_start date,period_end date,status text);
create table public.accounts_receivable_entries(id uuid primary key default gen_random_uuid(),insurer_id uuid,entry_date date,entry_type text,document_reference text,debit_amount numeric,credit_amount numeric,description text,created_by uuid);
create table public.policy_premium_details(policy_id uuid primary key references public.policies(id),od_premium numeric default 0,tp_premium numeric default 0,add_on_premium numeric default 0,cpa_opted boolean default false,cpa_amount numeric default 0,net_premium numeric default 0,gst_amount numeric default 0,gross_premium numeric default 0,gst_rule text,calculation_version text,calculation_overridden boolean,override_reason text);
create table public.policy_payin_details(policy_id uuid primary key references public.policies(id),payout_basis text,projected_od_percent numeric default 0,projected_od_amount numeric default 0,projected_tp_percent numeric default 0,projected_tp_amount numeric default 0,insurer_scheme_amount numeric default 0,total_projected_payin numeric default 0,commercial_status text,commercial_basis text,projected_commission_percent numeric,projected_commission_amount numeric,calculation_version text);
create table public.policy_intermediary_payouts(id uuid primary key default gen_random_uuid(),policy_id uuid references public.policies(id),created_at timestamptz default now(),status text default 'Pending',commercial_status text,gross_payout numeric default 0,partner_payout_amount numeric,payout_date date,voucher_number text,payout_basis text,od_payout_percent numeric default 0,od_payout_amount numeric default 0,tp_payout_percent numeric default 0,tp_payout_amount numeric default 0,partner_payout_percent numeric,calculation_version text);
create table public.non_motor_policy_details(policy_id uuid primary key references public.policies(id),category text not null,risk_title text,risk_location text,occupancy_type text,transit_from text,transit_to text,transit_mode text,nature_of_business text,liability_type text,employee_count int,annual_wages numeric,sum_insured numeric,risk_details jsonb);
create table public.life_health_cases(id uuid primary key default gen_random_uuid(),case_number text unique,business_line text,status text,sourcing_date date,customer_id uuid,insurance_company_id uuid,product_name text,proposal_number text,premium_paying_term text,policy_duration text,payment_frequency text,payment_mode text,premium_amount numeric,intermediary_id uuid,intermediary_type text,intermediary_code text,lead_source text,rm_employee_id uuid,rm_name text,remarks text,final_policy_id uuid unique references public.policies(id),converted_at timestamptz,converted_by uuid,created_by uuid);
create table public.life_health_policy_details(policy_id uuid primary key references public.policies(id),source_case_id uuid unique references public.life_health_cases(id),proposal_number text,premium_paying_term text,policy_duration text,payment_frequency text,payment_mode text,additional_details jsonb);
-- Synthetic boundary for the existing canonical Motor RPC. The full Motor engine
-- is exercised by its own regressions; this fixture tests the endorsement transaction.
create function public.save_motor_policy_with_date_approval_v1(p_operation text,p_payload jsonb,p_requester uuid,p_approval_id uuid,p_policy_id uuid) returns jsonb language plpgsql as $$
begin
 if p_policy_id<>'00000000-0000-0000-0000-000000000018' or p_operation<>'edit' or p_payload#>>'{policy,businessLine}'<>'Motor' or p_payload#>>'{premium,od}'<>'1000' or p_payload->>'vehicleClass'<>'PCP' then raise exception 'UNEXPECTED_CANONICAL_MOTOR_SAVE';end if;
 update public.policy_premium_details set od_premium=1000,net_premium=1000,gst_amount=180,gross_premium=1180 where policy_id=p_policy_id;
 return jsonb_build_object('ok',true,'policyId',p_policy_id);
end;$$;
grant usage on schema storage,auth to service_role;
grant select,insert,update,delete on all tables in schema public,storage to service_role;
\ir ../migrations/20261207133000_policy_endorsement_history.sql
\ir ../migrations/20261207143000_inline_endorsement_details.sql
insert into public.profiles values('00000000-0000-0000-0000-000000000001','it_super_user',true);
insert into public.customers(id,contact_name,phone,address) values('00000000-0000-0000-0000-000000000002','Original insured','9999999999','Original address');
insert into public.vehicles(id,vehicle_no,vehicle_no_normalized,chassis_no,engine_no) values('00000000-0000-0000-0000-000000000003','MP20AA1234','MP20AA1234','CHASSIS1','ENGINE1');
update public.vehicles set customer_id='00000000-0000-0000-0000-000000000002',vehicle_class_code='PCP',vehicle_type='PCP';
insert into public.insurance_companies values('00000000-0000-0000-0000-000000000004','general',true),('00000000-0000-0000-0000-000000000005','life',true),('00000000-0000-0000-0000-000000000006','health',true);
-- All policies share the same customer and vehicle, to detect master mutation.
insert into public.policies(id,customer_id,vehicle_id,insurance_company_id,policy_no,policy_no_normalized,policy_code,policy_type,business_line,issuance_date,start_date,end_date,insured_declared_value,premium_amount,intermediary_code,rm_name)
select ('00000000-0000-0000-0000-0000000000'||n)::uuid,'00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000004','TEST'||n,'TEST'||n,'POL'||n,'Package','Motor','2026-12-01','2026-12-01','2027-11-30',500000,1180,'PARTNER','RM' from generate_series(11,18) n;
update public.policies set business_line='Non Motor',vehicle_id=null,policy_type='Fire & Property' where id='00000000-0000-0000-0000-000000000018';
insert into public.non_motor_policy_details(policy_id,category,risk_title) values('00000000-0000-0000-0000-000000000018','Fire & Property','Original risk');
insert into public.policy_premium_details(policy_id,od_premium,net_premium,gst_amount,gross_premium) select id,1000,1000,180,1180 from public.policies;
insert into public.policy_payin_details(policy_id,commercial_status) select id,'needs_review' from public.policies;
insert into public.policy_intermediary_payouts(policy_id,commercial_status) select id,'needs_review' from public.policies;
insert into public.policy_intake_requests(id,policy_type,status,assigned_to_profile_id,ocr_fields,storage_bucket,storage_path)
select ('00000000-0000-0000-0000-0000000000'||(n+20))::uuid,'motor','in_review','00000000-0000-0000-0000-000000000001',jsonb_build_array(jsonb_build_object('key','policy_number','value','TEST'||n)),'policy-documents','source/'||n||'.pdf' from generate_series(11,18) n;
update public.policy_intake_requests set ocr_fields=ocr_fields||jsonb_build_array(jsonb_build_object('key','vehicle_registration_number','value','MP20AA1234')) where id='00000000-0000-0000-0000-000000000038';
insert into public.policy_intake_documents(id,intake_id,is_current,storage_bucket,storage_path,file_name,mime_type,file_size)
select ('00000000-0000-0000-0000-0000000000'||(n+40))::uuid,('00000000-0000-0000-0000-0000000000'||(n+20))::uuid,true,'policy-documents','source/'||n||'.pdf','source.pdf','application/pdf',200 from generate_series(11,18) n;
insert into public.policy_documents(policy_id,document_type,file_name,storage_bucket,storage_path,mime_type,file_size)
select id,'policy_copy','original.pdf','policy-documents','original/'||policy_no||'.pdf','application/pdf',200 from public.policies;
insert into storage.objects select storage_bucket,storage_path from public.policy_documents union all select storage_bucket,storage_path from public.policy_intake_documents;
insert into storage.objects values('policy-documents','endorsement-staging/00000000-0000-0000-0000-000000000014/00000000-0000-0000-0000-000000000034/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000099.pdf');
insert into public.accounts_invoice_lines values('00000000-0000-0000-0000-000000000014');
insert into public.claims values('00000000-0000-0000-0000-000000000015');
update public.policy_payin_details set total_projected_payin=100 where policy_id='00000000-0000-0000-0000-000000000016';
create function public.test_endorsement_payload(n int,target text default null) returns jsonb language sql as $$
select jsonb_build_object('policy',jsonb_build_object('businessLine','Motor','policyNumber','TEST'||n,'insuranceCompanyId','00000000-0000-0000-0000-000000000004','validFrom','2026-12-01','validUpto','2027-11-30','issuanceDate','2026-12-01','intermediaryCode','PARTNER','rmName','RM','policyType','Package','idv','500000','remarks','Test correction'),
'premium',jsonb_build_object('od','1000','tp','0','addOnPremium','0','cpa','0','cpaOpted',false),
'endorsement',jsonb_build_object('customerRevision','2026-12-01 UTC','vehicleRevision','2026-12-01 UTC','confirmed',true,'financialAuthorized',true,'master',jsonb_build_object('name','Corrected insured','address','Corrected address','phone','9999999998','registration','MP20AA1234','chassis','CHASSIS1','engine','ENGINE1'),
'conversion',case when target is not null then jsonb_build_object('target',target,'insurerId',case target when 'Life' then '00000000-0000-0000-0000-000000000005' when 'Health' then '00000000-0000-0000-0000-000000000006' else '00000000-0000-0000-0000-000000000004' end,'product','Test product','category','Fire & Property','risk',jsonb_build_object('riskTitle','Warehouse','riskLocation','Test city','occupancyType','Storage'),'net','1000','gst',case when target='Non Motor' then '180' else '0' end,'gross',case when target='Non Motor' then '1180' else '1000' end,'sumInsured','500000','proposal','PROPOSAL'||n,'sourcingDate','2026-11-30','frequency','Annually','paymentMode','UPI') end))
$$;
create function public.test_endorsement_save(n int,payload jsonb) returns jsonb language sql as $$
select public.save_policy_endorsement_v1(('00000000-0000-0000-0000-0000000000'||n)::uuid,('00000000-0000-0000-0000-0000000000'||(n+20))::uuid,('00000000-0000-0000-0000-0000000000'||(n+40))::uuid,'2026-12-01 UTC','00000000-0000-0000-0000-000000000001',payload,null)
$$;
create function public.test_reverse_payload() returns jsonb language sql as $$
select jsonb_set(jsonb_set(public.test_endorsement_payload(18,'Non Motor'),'{policy,businessLine}','"Non Motor"'),'{endorsement,conversion}',
'{"target":"Motor","insurerId":"00000000-0000-0000-0000-000000000004","product":"Package","net":"1000","gst":"180","gross":"1180","sumInsured":"500000","risk":{"vehicleId":"00000000-0000-0000-0000-000000000003","vehicleRevision":"2026-12-01 UTC","od":"1000","tp":"0","addOn":"0","cpa":"0"}}')
$$;
set role service_role;
do $$begin
 begin
 perform public.test_endorsement_save(18,jsonb_set(public.test_reverse_payload(),'{endorsement,conversion,risk,vehicleRevision}','"2026-12-02 UTC"'));
 raise exception 'Stale vehicle accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_RELATIONSHIP_UNVERIFIED' then raise; end if; end;
 if not exists(select 1 from public.non_motor_policy_details where policy_id='00000000-0000-0000-0000-000000000018') then raise exception 'Reverse rollback lost risk'; end if;
end$$;
select public.test_endorsement_save(18,public.test_reverse_payload());
select public.test_endorsement_save(11,public.test_endorsement_payload(11,'Non Motor'));
select public.test_endorsement_save(12,public.test_endorsement_payload(12,'Life'));
select public.test_endorsement_save(13,public.test_endorsement_payload(13,'Health'));
do $$begin
 begin
 perform public.test_endorsement_save(14,jsonb_set(public.test_endorsement_payload(14),'{premium,od}','"1200"'));
 raise exception 'Posted premium edit accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_POSTED_PREMIUM_EDIT' then raise; end if; end;
 begin
 perform public.test_endorsement_save(15,public.test_endorsement_payload(15,'Non Motor'));
 raise exception 'Claim dependency accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_CONVERSION_DEPENDENCIES' then raise; end if; end;
 begin
 perform public.test_endorsement_save(16,public.test_endorsement_payload(16,'Life'));
 raise exception 'Commercial projection accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_CONVERSION_COMMERCIAL_REVIEW' then raise; end if; end;
 begin
 perform public.test_endorsement_save(17,jsonb_set(public.test_endorsement_payload(17,'Health'),'{endorsement,conversion,gross}','"1200"'));
 raise exception 'Invalid premium accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_CONVERSION_PREMIUM' then raise; end if; end;
end$$;
select public.test_endorsement_save(14,jsonb_set(jsonb_set(public.test_endorsement_payload(14),'{endorsement,adjustment}', '{"premiumDelta":"100","payinDelta":"20","payoutDelta":"10","reason":"Verified adjustment"}'),'{endorsement,uploadedCopy}', '{"storagePath":"endorsement-staging/00000000-0000-0000-0000-000000000014/00000000-0000-0000-0000-000000000034/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000099.pdf","fileName":"additional.pdf","size":200}'));
reset role;
do $$begin
 if (select count(*) from public.policies where business_line in ('Non Motor','Life','Health') and vehicle_id is null)<>3 then raise exception 'Conversion links incorrect'; end if;
 if (select count(*) from public.non_motor_policy_details where category='Fire & Property' and risk_title='Warehouse')<>1 then raise exception 'Non Motor target missing'; end if;
 if (select count(*) from public.life_health_cases where status='issued')<>2 or (select count(*) from public.life_health_policy_details)<>2 then raise exception 'Life/Health target missing'; end if;
 if (select count(*) from public.policy_intake_requests where status='completed')<>5 then raise exception 'Intake completion mismatch'; end if;
 if (select count(*) from public.policy_endorsements where before_details #>> '{policy,business_line}'='Motor')<>4 then raise exception 'Historical snapshot missing'; end if;
 if (select count(*) from public.policy_endorsements where after_details #>> '{policy,business_line}' in ('Non Motor','Life','Health'))<>3 then raise exception 'After snapshot missing'; end if;
 if (select count(*) from public.policy_documents where document_type='policy_copy')<>8 then raise exception 'Original PDF lost'; end if;
 if (select count(*) from public.policy_documents where document_type='endorsement_copy')<>5 then raise exception 'Endorsement copy missing'; end if;
 if (select gross_premium from public.policy_premium_details where policy_id='00000000-0000-0000-0000-000000000014')<>1180 then raise exception 'Posted premium changed'; end if;
 if (select count(*) from public.policy_endorsement_financial_adjustments where status='Pending review' and premium_delta=100)<>1 then raise exception 'Financial adjustment missing'; end if;
 if (select count(*) from public.policy_endorsed_customer_details)<>5 then raise exception 'Failed transaction did not roll back'; end if;
 if (select contact_name from public.customers limit 1)<>'Original insured' then raise exception 'Shared customer changed'; end if;
 if (select count(*) from public.policies where business_line='Motor')<>5 then raise exception 'Failed conversion changed policy'; end if;
 if not exists(select 1 from public.policy_endorsements where before_details#>>'{policy,business_line}'='Non Motor' and before_details#>>'{non_motor,risk_title}'='Original risk' and after_details#>>'{policy,business_line}'='Motor') then raise exception 'Reverse historical risk not retained'; end if;
 if exists(select 1 from public.non_motor_policy_details where policy_id='00000000-0000-0000-0000-000000000018') then raise exception 'Reverse active risk not removed'; end if;
 if has_function_privilege('authenticated','public.convert_motor_endorsement_business_line_v1(uuid,uuid,jsonb,jsonb,text,text)','execute') then raise exception 'Client conversion permission leaked'; end if;
end$$;
set role service_role;
do $$begin
 begin
 delete from storage.objects where bucket_id='policy-documents' and name='source/14.pdf';
 raise exception 'Source PDF deletion accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_STORAGE_IMMUTABLE' then raise; end if; end;
 begin
 update public.policy_intake_documents set storage_path='changed.pdf' where id='00000000-0000-0000-0000-000000000054';
 raise exception 'Source metadata change accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_DOCUMENT_IMMUTABLE' then raise; end if; end;
end$$;
reset role;
\echo Actual inline endorsement transaction regression passed.

\ir ../migrations/20261208073500_extend_same_line_policy_endorsements.sql

insert into public.policy_intake_requests(id,policy_type,status,assigned_to_profile_id,ocr_fields,storage_bucket,storage_path)
select ('00000000-0000-0000-0000-0000000000'||(n+60))::uuid,case n when 11 then 'non_motor' when 12 then 'life' else 'health' end,'in_review','00000000-0000-0000-0000-000000000001',jsonb_build_array(jsonb_build_object('key','policy_number','value','TEST'||n)),'policy-documents','same/'||n||'.pdf' from generate_series(11,13) n;
insert into public.policy_intake_documents(id,intake_id,is_current,storage_bucket,storage_path,file_name,mime_type,file_size)
select ('00000000-0000-0000-0000-0000000000'||(n+80))::uuid,('00000000-0000-0000-0000-0000000000'||(n+60))::uuid,true,'policy-documents','same/'||n||'.pdf','same.pdf','application/pdf',200 from generate_series(11,13) n;
insert into storage.objects select storage_bucket,storage_path from public.policy_intake_documents where storage_path like 'same/%';
set role service_role;
do $$declare n int; p public.policies%rowtype; payload jsonb; begin
 for n in 11..13 loop
 select * into p from public.policies where id=('00000000-0000-0000-0000-0000000000'||n)::uuid;
 payload:=jsonb_build_object('policy',jsonb_build_object('businessLine',p.business_line,'policyNumber','NEW'||n,'remarks','Same line correction'),'endorsement',jsonb_build_object('customerRevision','2026-12-01 UTC','confirmed',true,'financialAuthorized',true,'master',jsonb_build_object('name','Same line insured','address','Same line address','registration','','chassis','','engine',''),'sameLine',case when n=11 then jsonb_build_object('riskTitle','Corrected warehouse','riskLocation','Corrected city','oldRiskTitle','Warehouse','oldRiskLocation','Test city') else jsonb_build_object('paymentMode','Cheque','oldPaymentMode','UPI') end));
 perform public.save_policy_endorsement_v1(p.id,('00000000-0000-0000-0000-0000000000'||(n+60))::uuid,('00000000-0000-0000-0000-0000000000'||(n+80))::uuid,p.updated_at,'00000000-0000-0000-0000-000000000001',payload,null);
 end loop;
end$$;
reset role;
do $$begin
 if (select count(*) from public.policy_endorsements where before_details#>>'{policy,business_line}'=after_details#>>'{policy,business_line}' and before_details#>>'{policy,business_line}' in ('Non Motor','Life','Health'))<>3 then raise exception 'Same-line snapshots missing'; end if;
 if exists(select 1 from public.policy_endorsements where before_details#>>'{policy,business_line}'=after_details#>>'{policy,business_line}' and before_details#>>'{policy,business_line}' in ('Non Motor','Life','Health') and (before_details->'premium' is distinct from after_details->'premium' or before_details->'payin' is distinct from after_details->'payin' or before_details->'payout' is distinct from after_details->'payout')) then raise exception 'Same-line financial data changed'; end if;
 if not exists(select 1 from public.non_motor_policy_details where risk_title='Corrected warehouse') then raise exception 'Same-line risk change missing'; end if;
 if (select count(*) from public.life_health_cases where payment_mode='Cheque')<>2 then raise exception 'Life/Health case corrections missing'; end if;
 if (select count(*) from public.policy_documents where document_type='policy_copy')<>8 then raise exception 'Original PDF lost'; end if;
 if (select count(*) from public.policy_documents where document_type='endorsement_copy')<>8 then raise exception 'Same-line PDF missing'; end if;
 if (select contact_name from public.customers limit 1)<>'Original insured' then raise exception 'Shared customer changed'; end if;
end$$;
\echo Same-line Non-Motor, Life and Health transaction regression passed.


-- Complete editor transaction fixture: extend synthetic schema only, never production.
alter table public.policies add column status text default 'active', add column policy_term text;
alter table public.non_motor_policy_details add column annual_turnover numeric, add column deductible numeric, add column proposal_number text, add column previous_insurer text, add column previous_policy_number text, add column previous_claims text, add column add_ons text, add column warranties text, add column special_conditions text, add column endorsements text, add column remarks text, add column additional_details jsonb;
alter table public.life_health_cases add column intermediary_mobile text, add column rm_code text;
alter table public.policy_payin_details add column tds_percent numeric, add column tds_amount numeric, add column payin_after_tds numeric;
alter table public.policy_intermediary_payouts add column intermediary_type text, add column intermediary_code text, add column retention_amount numeric;
create table public.policy_date_otp_approvals(id uuid primary key,requester_id uuid,operation text,existing_policy_id uuid,issuance_date date,policy_number text,verified_at timestamptz,consumed_at timestamptz,resulting_policy_id uuid);
grant select,update on public.policy_date_otp_approvals to service_role;

\ir ../migrations/20261208100000_full_policy_endorsement_editor.sql

insert into public.policy_intake_requests(id,policy_type,status,assigned_to_profile_id,ocr_fields,storage_bucket,storage_path)
select ('00000000-0000-0000-0000-000000000'||(n+100))::uuid,case n when 11 then 'non_motor' when 12 then 'life' else 'health' end,'in_review','00000000-0000-0000-0000-000000000001',jsonb_build_array(jsonb_build_object('key','policy_number','value','NEW'||n)),'policy-documents','full/'||n||'.pdf' from generate_series(11,13) n;
insert into public.policy_intake_documents(id,intake_id,is_current,storage_bucket,storage_path,file_name,mime_type,file_size)
select ('00000000-0000-0000-0000-000000000'||(n+120))::uuid,('00000000-0000-0000-0000-000000000'||(n+100))::uuid,true,'policy-documents','full/'||n||'.pdf','full.pdf','application/pdf',200 from generate_series(11,13) n;
insert into storage.objects select storage_bucket,storage_path from public.policy_intake_documents where storage_path like 'full/%';
-- Keep dates valid even when CI is replayed months later.
update public.policies set issuance_date=(now() at time zone 'Asia/Kolkata')::date where policy_no in ('NEW11','NEW12','NEW13');
set role service_role;
do $$declare n int; p public.policies%rowtype; patch jsonb; details jsonb; case_patch jsonb; premium jsonb; payload jsonb; iid uuid; did uuid;
begin
 for n in 11..13 loop
 select * into p from public.policies where id=('00000000-0000-0000-0000-0000000000'||n)::uuid;
 iid:=('00000000-0000-0000-0000-000000000'||(n+100))::uuid;
 did:=('00000000-0000-0000-0000-000000000'||(n+120))::uuid;
 patch:=to_jsonb(p)||jsonb_build_object('policy_no','FULL'||n,'policy_product','Endorsed product '||n,'premium_amount',2200,'insured_declared_value',450000,'end_date',p.end_date+1);
 select to_jsonb(pr)||jsonb_build_object('net_premium',2200,'gross_premium',2200,'gst_amount',0) into premium from public.policy_premium_details pr where pr.policy_id=p.id;
 if n=11 then
   select to_jsonb(d)||jsonb_build_object('risk_title','Full risk','risk_location','Updated location','sum_insured',450000,'warranties','Updated warranty') into details from public.non_motor_policy_details d where d.policy_id=p.id;
   case_patch:=null;
 else
   select to_jsonb(d)||jsonb_build_object('payment_mode','UPI','payment_frequency','Monthly','proposal_number','FULLPROP'||n) into details from public.life_health_policy_details d where d.policy_id=p.id;
   select to_jsonb(c)||jsonb_build_object('payment_mode','UPI','payment_frequency','Monthly','proposal_number','FULLPROP'||n,'product_name','Endorsed product '||n,'premium_amount',2200) into case_patch from public.life_health_cases c where c.final_policy_id=p.id;
 end if;
 payload:=jsonb_build_object('policy',jsonb_build_object('businessLine',p.business_line,'policyNumber','FULL'||n,'remarks','Full edit'),'endorsement',jsonb_build_object('customerRevision','2026-12-01 UTC','confirmed',true,'financialAuthorized',true,'master',jsonb_build_object('name','Full insured '||n,'address','New address','phone','9999999998','registration','','chassis','','engine',''),'sameLine',jsonb_build_object('fullEditRequired','1'),'fullEdit',jsonb_build_object('policy',patch,'details',details,'case',case_patch,'premium',premium,'email','full@example.test')));
 -- Stale revision must never change the row or complete the intake.
 begin
 perform public.save_policy_endorsement_v1(p.id,iid,did,p.updated_at-interval '1 second','00000000-0000-0000-0000-000000000001',payload,null);
 raise exception 'Stale full endorsement accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_POLICY_CHANGED' then raise; end if; end;
 perform public.save_policy_endorsement_v1(p.id,iid,did,p.updated_at,'00000000-0000-0000-0000-000000000001',payload,null);
 end loop;
end$$;
reset role;
do $$begin
 if (select count(*) from public.policies where policy_no in ('FULL11','FULL12','FULL13') and premium_amount=2200 and insured_declared_value=450000)<>3 then raise exception 'Full current policies missing'; end if;
 if (select count(*) from public.policy_endorsements where before_details#>>'{policy,policy_no}' in ('NEW11','NEW12','NEW13') and after_details#>>'{policy,policy_no}' in ('FULL11','FULL12','FULL13'))<>3 then raise exception 'Full immutable history missing'; end if;
 if (select count(*) from public.policy_endorsement_numbers where normalized_number in ('TEST11','TEST12','TEST13','NEW11','NEW12','NEW13','FULL11','FULL12','FULL13'))<>9 then raise exception 'Prior/current aliases missing'; end if;
 if (select count(*) from public.policy_intake_requests where status='completed' and storage_path like 'full/%')<>3 then raise exception 'Full intakes not completed'; end if;
 if not exists(select 1 from public.non_motor_policy_details where risk_title='Full risk' and warranties='Updated warranty') then raise exception 'Full risk detail missing'; end if;
 if (select count(*) from public.life_health_cases where payment_frequency='Monthly' and proposal_number like 'FULLPROP%')<>2 then raise exception 'Full Life/Health case data missing'; end if;
 if (select count(*) from public.policy_endorsed_customer_details where insured_email='full@example.test' and email_overridden)<>3 then raise exception 'Policy-local email missing'; end if;
 if (select contact_name from public.customers limit 1)<>'Original insured' then raise exception 'Shared master mutated'; end if;
 if (select count(*) from public.policy_documents where document_type='policy_copy')<>8 or (select count(*) from public.policy_documents where document_type='endorsement_copy')<>11 then raise exception 'Document version count incorrect'; end if;
 if has_function_privilege('authenticated','public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid)','execute') then raise exception 'Client endorsement permission leaked'; end if;
end$$;
\echo Full Non-Motor, Life and Health endorsement regression passed.


\ir ../migrations/20261208123000_direct_policy_endorsement.sql
insert into public.profiles values('00000000-0000-0000-0000-000000000009','operations_head_life',true);
insert into storage.objects
select 'policy-documents','endorsement-staging/'||id::text||'/direct/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000099.pdf'
from public.policies where policy_no in ('FULL11','FULL12','FULL13','TEST14');
set role service_role;
do $$declare n int; p public.policies%rowtype; payload jsonb; patch jsonb; details jsonb; case_patch jsonb; premium jsonb; copy jsonb; path text; count_before int; begin
 select count(*) into count_before from public.policy_intake_requests;
 for n in 11..14 loop
  select * into p from public.policies where id=('00000000-0000-0000-0000-0000000000'||n)::uuid;
  path:='endorsement-staging/'||p.id::text||'/direct/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000099.pdf';
  copy:=jsonb_build_object('storagePath',path,'fileName','direct.pdf','size',200);
  if n=14 then
   payload:=jsonb_set(public.test_endorsement_payload(n),'{policy,policyNumber}',to_jsonb('DIRECT'||n));
   payload:=jsonb_set(payload,'{endorsement,direct}','true');
   payload:=jsonb_set(payload,'{endorsement,uploadedCopy}',copy);
  else
   patch:=to_jsonb(p)||jsonb_build_object('policy_no','DIRECT'||n,'policy_product','Direct product '||n);
   select to_jsonb(pr) into premium from public.policy_premium_details pr where pr.policy_id=p.id;
   if n=11 then
    select to_jsonb(d)||jsonb_build_object('risk_title','Direct risk') into details from public.non_motor_policy_details d where d.policy_id=p.id;
    case_patch:=null;
   else
    select to_jsonb(d)||jsonb_build_object('payment_mode','Cheque') into details from public.life_health_policy_details d where d.policy_id=p.id;
    select to_jsonb(c)||jsonb_build_object('payment_mode','Cheque','product_name','Direct product '||n) into case_patch from public.life_health_cases c where c.final_policy_id=p.id;
   end if;
   payload:=jsonb_build_object('policy',jsonb_build_object('businessLine',p.business_line,'policyNumber','DIRECT'||n,'remarks','Direct edit'),'endorsement',jsonb_build_object('direct',true,'customerRevision','2026-12-01 UTC','confirmed',true,'financialAuthorized',true,'master',jsonb_build_object('name','Direct insured '||n,'address','Direct address','phone','9999999998','registration','','chassis','','engine',''),'sameLine',jsonb_build_object('fullEditRequired','1'),'fullEdit',jsonb_build_object('policy',patch,'details',details,'case',case_patch,'premium',premium,'email','direct@example.test'),'uploadedCopy',copy));
  end if;
  begin
   perform public.save_policy_endorsement_v1(p.id,null,null,p.updated_at,'00000000-0000-0000-0000-000000000001',payload #- '{endorsement,uploadedCopy}',null);
   raise exception 'Missing direct PDF accepted';
  exception when raise_exception then if sqlerrm<>'ENDORSEMENT_DOCUMENT_CHANGED' then raise; end if; end;
  begin
   perform public.save_policy_endorsement_v1(p.id,null,null,p.updated_at,'00000000-0000-0000-0000-000000000009',payload,null);
   raise exception 'Unauthorized direct endorsement accepted';
  exception when raise_exception then if sqlerrm not in ('ENDORSEMENT_DIRECT_DENIED','ENDORSEMENT_SAME_LINE_DENIED') then raise; end if; end;
  perform public.save_policy_endorsement_v1(p.id,null,null,p.updated_at,'00000000-0000-0000-0000-000000000001',payload,null);
 end loop;
 if (select count(*) from public.policy_intake_requests)<>count_before then raise exception 'Direct endorsement created an intake'; end if;
end$$;
reset role;
do $$begin
 if (select count(*) from public.policy_endorsements where intake_id is null and source_document_id is null and after_details#>>'{policy,policy_no}' like 'DIRECT%')<>4 then raise exception 'Direct history missing'; end if;
 if (select count(*) from public.policies where policy_no like 'DIRECT%')<>4 then raise exception 'Direct current policy missing'; end if;
 if (select count(*) from public.policy_documents where document_type='endorsement_copy' and source_intake_id is null and source_intake_document_id is null)<>4 then raise exception 'Direct PDF missing'; end if;
 if (select count(*) from public.policy_documents where document_type='policy_copy')<>8 then raise exception 'Original PDF lost'; end if;
 if (select count(*) from public.policy_endorsement_numbers where normalized_number like 'DIRECT%')<>4 then raise exception 'Direct policy search aliases missing'; end if;
 if (select gross_premium from public.policy_premium_details where policy_id='00000000-0000-0000-0000-000000000014')<>1180 then raise exception 'Posted premium changed'; end if;
 if has_function_privilege('authenticated','public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid)','execute') then raise exception 'Client endorsement permission leaked'; end if;
end$$;
\echo Direct endorsement for all four business lines passed without creating an intake.


\ir ../migrations/20261208140000_automatic_endorsement_adjustment.sql
\ir ../migrations/20261208160000_fix_endorsement_specification_json_operator_precedence.sql
\ir ../migrations/20261208160000_fix_endorsement_specification_json_operator_precedence.sql
insert into public.accounts_invoice_lines(policy_id)
select id from public.policies where id in ('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000013','00000000-0000-0000-0000-000000000015','00000000-0000-0000-0000-000000000016');
insert into storage.objects
select 'policy-documents','endorsement-staging/'||id::text||'/direct/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000098.pdf' from public.policies where id in ('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000013','00000000-0000-0000-0000-000000000015','00000000-0000-0000-0000-000000000016');
set role service_role;
do $$declare n int; p public.policies%rowtype; snap jsonb; aftersnap jsonb; payload jsonb; patch jsonb; details jsonb; case_patch jsonb; premium jsonb; copy jsonb; booked jsonb; revised jsonb; delta jsonb; plan jsonb; change_amount numeric; before_count int; begin
 select count(*) into before_count from public.policy_endorsement_financial_adjustments;
 foreach n in array array[11,12,13,15,16] loop
  select * into p from public.policies where id=('00000000-0000-0000-0000-0000000000'||n)::uuid;
  snap:=public.policy_endorsement_snapshot_v1(p.id);
  booked:=jsonb_build_object('premium',coalesce((snap#>>'{premium,gross_premium}')::numeric,p.premium_amount,0),'payin',coalesce((snap#>>'{payin,total_projected_payin}')::numeric,0),'payout',case when p.business_line='Motor' then coalesce((snap#>>'{payout,-1,gross_payout}')::numeric,(snap#>>'{payout,-1,partner_payout_amount}')::numeric,0) else coalesce((snap#>>'{payout,-1,partner_payout_amount}')::numeric,(snap#>>'{payout,-1,gross_payout}')::numeric,0) end);
  change_amount:=case when n=11 then -100 when n=12 then 100 when n=15 then 118 else 0 end;
  delta:=jsonb_build_object('premium',change_amount,'payin',0,'payout',case when n=13 then 10 else 0 end);
  revised:=jsonb_build_object('premium',(booked->>'premium')::numeric+change_amount,'payin',(booked->>'payin')::numeric,'payout',(booked->>'payout')::numeric+(delta->>'payout')::numeric);
  plan:=jsonb_build_object('recorded',booked,'calculated',booked,'protected',true,'proposed',revised,'delta',delta,'reason',case when n=16 then '' else 'Verified automatic adjustment' end);
  copy:=jsonb_build_object('storagePath','endorsement-staging/'||p.id::text||'/direct/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000098.pdf','fileName','automatic.pdf','size',200);
  if n>=15 then
   payload:=jsonb_set(public.test_endorsement_payload(n),'{policy,policyNumber}',to_jsonb('AUTO'||n));
   payload:=jsonb_set(payload,'{premium,od}',to_jsonb(case when n=15 then '1100' else '1000' end));
   payload:=jsonb_set(payload,'{endorsement,master,specification}',jsonb_build_object('vehicle_class_code','PCP','make','Synthetic Make','model','Synthetic Model','fuel_type','Diesel','year','2020','rto_state','MP','rto_name','Synthetic RTO','capacity','5'));
   payload:=jsonb_set(payload,'{endorsement,direct}','true');
   payload:=jsonb_set(payload,'{endorsement,uploadedCopy}',copy);
  else
   patch:=to_jsonb(p)||jsonb_build_object('policy_no','AUTO'||n,'premium_amount',(revised->>'premium')::numeric);
   premium:=snap->'premium'||jsonb_build_object('gross_premium',(revised->>'premium')::numeric);
   details:=case when n=11 then snap->'non_motor' else snap->'life_health' end;
   case_patch:=case when n=11 then null else snap->'life_health_case' end;
   payload:=jsonb_build_object('policy',jsonb_build_object('businessLine',p.business_line,'policyNumber','AUTO'||n,'remarks','Automatic endorsement'),'endorsement',jsonb_build_object('direct',true,'customerRevision','2026-12-01 UTC','confirmed',true,'financialAuthorized',true,'master',jsonb_build_object('name','Automatic insured','address','Automatic address','phone','9999999998','registration','','chassis','','engine',''),'sameLine',jsonb_build_object('fullEditRequired','1'),'fullEdit',jsonb_build_object('policy',patch,'details',details,'case',case_patch,'premium',premium,'payin',snap->'payin','payout',coalesce(snap#>'{payout,-1}','{}'::jsonb)||jsonb_build_object('gross_payout',(revised->>'payout')::numeric),'email','auto@example.test'),'uploadedCopy',copy));
  end if;
  begin
   perform public.save_policy_endorsement_with_auto_adjustment_v1(p.id,null,null,p.updated_at,'00000000-0000-0000-0000-000000000001',payload,jsonb_set(plan,'{delta,premium}',to_jsonb(change_amount+1)),null);
   raise exception 'Tampered delta accepted';
  exception when raise_exception then if sqlerrm<>'ENDORSEMENT_AUTO_ADJUSTMENT_CHANGED' then raise; end if; end;
  begin
   perform public.save_policy_endorsement_with_auto_adjustment_v1(p.id,null,null,p.updated_at,'00000000-0000-0000-0000-000000000001',payload,jsonb_set(plan,'{recorded,premium}',to_jsonb((booked->>'premium')::numeric+1)),null);
   raise exception 'Stale financial baseline accepted';
  exception when raise_exception then if sqlerrm<>'ENDORSEMENT_AUTO_ADJUSTMENT_CHANGED' then raise; end if; end;
  if n>=15 then
   begin
    perform public.save_policy_endorsement_with_auto_adjustment_v1(p.id,null,null,p.updated_at,'00000000-0000-0000-0000-000000000001',jsonb_set(payload,'{endorsement,master,specification,unauthorized_field}','"unexpected"'::jsonb),plan,null);
    raise exception 'Unauthorized specification accepted';
   exception when raise_exception then if sqlerrm<>'ENDORSEMENT_MASTER_INVALID' then raise; end if; end;
  end if;
  perform public.save_policy_endorsement_with_auto_adjustment_v1(p.id,null,null,p.updated_at,'00000000-0000-0000-0000-000000000001',payload,plan,null);
  if n>=15 and not exists(select 1 from public.policy_endorsed_vehicle_details where policy_id=p.id and specification=payload#>'{endorsement,master,specification}') then raise exception 'Motor specification not persisted for %',n; end if;
  aftersnap:=public.policy_endorsement_snapshot_v1(p.id);
  if aftersnap->'premium' is distinct from snap->'premium' or aftersnap->'payin' is distinct from snap->'payin' or aftersnap->'payout' is distinct from snap->'payout' then raise exception 'Protected financial data changed for %',n; end if;
  if n<>16 and not exists(select 1 from public.policy_endorsement_financial_adjustments where policy_id=p.id and premium_delta=change_amount and payout_delta=(delta->>'payout')::numeric and status='Pending review' and proposed_financial_details->'revised'=revised) then raise exception 'Automatic adjustment missing for %',n; end if;
  if n=16 and exists(select 1 from public.policy_endorsement_financial_adjustments where policy_id=p.id) then raise exception 'Unchanged amounts created an adjustment'; end if;
  if n<>16 then
   select * into p from public.policies where id=p.id;
   begin
    perform public.save_policy_endorsement_with_auto_adjustment_v1(p.id,null,null,p.updated_at,'00000000-0000-0000-0000-000000000001',payload,plan,null);
    raise exception 'Duplicate financial adjustment accepted';
   exception when raise_exception then if sqlerrm<>'ENDORSEMENT_AUTO_ADJUSTMENT_PREVIOUS' then raise; end if; end;
  end if;
 end loop;
 if (select count(*) from public.policy_endorsement_financial_adjustments)<>before_count+4 then raise exception 'Unexpected number of automatic adjustments'; end if;
end$$;
reset role;
do $$begin
 if (select count(*) from public.policies where policy_no like 'AUTO%')<>5 then raise exception 'Automatic endorsement current policies missing'; end if;
 if has_function_privilege('authenticated','public.save_policy_endorsement_with_auto_adjustment_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,jsonb,uuid)','execute') or has_function_privilege('anon','public.save_policy_endorsement_with_auto_adjustment_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,jsonb,uuid)','execute') then raise exception 'Client automatic endorsement permission leaked'; end if;
end$$;
\echo Automatic endorsement adjustment integration passed for Motor, Non-Motor, Life and Health.


-- New common-master correction regression, isolated synthetic fixtures only.
alter table public.customers add column profile_id uuid, add column updated_by uuid;
alter table public.vehicles add column make text, add column model text, add column fuel_type text, add column year int, add column rto_state text, add column rto_name text, add column engine_capacity_cc numeric, add column seating_capacity int, add column gvw_kg numeric;
\ir ../migrations/20261208170000_motor_endorsement_common_master_correction.sql
-- Reconcile synthetic legacy overrides before testing the new behaviour.
delete from public.policy_endorsed_customer_details;
delete from public.policy_endorsed_vehicle_details;
insert into storage.objects select 'policy-documents','endorsement-staging/'||id::text||'/direct/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000097.pdf' from public.policies where policy_no='AUTO16';
insert into public.vehicles(id,vehicle_no,vehicle_no_normalized,chassis_no,engine_no) values('00000000-0000-0000-0000-000000000090','MP20ZZ9999','MP20ZZ9999','CONFLICTCHASSIS','CONFLICTENGINE');
set role service_role;
do $test$
declare p public.policies%rowtype; payload jsonb; previous jsonb; result jsonb; c_revision timestamptz; v_revision timestamptz;
begin
 select * into strict p from public.policies where policy_no='AUTO16';
 select updated_at into c_revision from public.customers where id=p.customer_id;
 select updated_at into v_revision from public.vehicles where id=p.vehicle_id;
 select jsonb_agg(to_jsonb(e) order by e.id) into previous from public.policy_endorsements e;
 payload:=public.test_endorsement_payload(16);
 payload:=jsonb_set(payload,'{policy,policyNumber}','"MASTER16"');
 payload:=jsonb_set(payload,'{endorsement,direct}','true');
 payload:=jsonb_set(payload,'{endorsement,masterCorrectionConfirmed}','true');
 payload:=jsonb_set(payload,'{endorsement,customerRevision}',to_jsonb(c_revision));
 payload:=jsonb_set(payload,'{endorsement,vehicleRevision}',to_jsonb(v_revision));
 payload:=jsonb_set(payload,'{endorsement,uploadedCopy}',jsonb_build_object('storagePath','endorsement-staging/'||p.id::text||'/direct/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000097.pdf','fileName','master.pdf','size',200));
 payload:=jsonb_set(payload,'{endorsement,master,specification}',jsonb_build_object('vehicle_class_code','PCP','make','Synthetic Make','model','Corrected Model','fuel_type','Diesel','year','2020','rto_state','MP','rto_name','Synthetic RTO','capacity','1200'));
 payload:=jsonb_set(payload,'{endorsement,master,registration}','"MP20AA5678"');
 begin
   perform public.save_policy_endorsement_v1(p.id,null,null,p.updated_at,'00000000-0000-0000-0000-000000000001',jsonb_set(payload,'{endorsement,master,registration}','"MP20ZZ9999"'),null);
   raise exception 'Duplicate master registration accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_VEHICLE_IDENTITY_CONFLICT' then raise; end if; end;
 if (select contact_name from public.customers where id=p.customer_id)<>'Original insured' then raise exception 'Failed transaction changed customer'; end if;
 result:=public.save_policy_endorsement_v1(p.id,null,null,p.updated_at,'00000000-0000-0000-0000-000000000001',payload,null);
 if result->>'ok' is distinct from 'true' then raise exception 'Master save failed'; end if;
 if not exists(select 1 from public.customers where id=p.customer_id and contact_name='Corrected insured' and phone='9999999998' and address='Corrected address') then raise exception 'Common customer not updated'; end if;
 if not exists(select 1 from public.vehicles where id=p.vehicle_id and vehicle_no='MP20AA5678' and model='Corrected Model' and engine_capacity_cc=1200) then raise exception 'Common vehicle not updated'; end if;
 if exists(select 1 from public.policy_endorsed_customer_details where policy_id=p.id) or exists(select 1 from public.policy_endorsed_vehicle_details where policy_id=p.id) then raise exception 'Policy-local override retained'; end if;
 if not exists(select 1 from public.policies x join public.vehicles v on v.id=x.vehicle_id join public.customers c on c.id=x.customer_id where x.id<>p.id and x.vehicle_id=p.vehicle_id and v.vehicle_no='MP20AA5678' and c.contact_name='Corrected insured') then raise exception 'Shared record did not reflect correction'; end if;
 if (select jsonb_agg(to_jsonb(e) order by e.id) from public.policy_endorsements e where e.id in (select (j->>'id')::uuid from jsonb_array_elements(previous) j)) is distinct from previous then raise exception 'Previous history altered'; end if;
 if not exists(select 1 from public.policy_endorsements where policy_id=p.id and after_details#>>'{policy,policy_no}'='MASTER16' and before_details#>>'{vehicle,vehicle_no}'='MP20AA1234' and after_details#>>'{vehicle,vehicle_no}'='MP20AA5678') then raise exception 'Master correction snapshots missing'; end if;
end;
$test$;
reset role;
\echo Common Motor master correction and rollback assertions passed.


\ir ../migrations/20261208180000_endorsement_copy_revisions.sql
insert into storage.objects select 'policy-documents','endorsement-copy-revisions/'||policy_id||'/'||document_id||'/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000096.pdf' from public.policy_endorsements limit 1;
set role service_role;
do $test$
declare e public.policy_endorsements%rowtype; revision uuid; replacement uuid; path text; before_snapshot jsonb;
begin
 select * into e from public.policy_endorsements order by id limit 1;
 -- Use the exact staged object from the synthetic fixture.
 select name into path from storage.objects where name like 'endorsement-copy-revisions/%' limit 1;
 select * into e from public.policy_endorsements where document_id=split_part(path,'/',3)::uuid;
 before_snapshot:=to_jsonb(e);
 revision:=public.manage_endorsement_copy_v1(e.policy_id,e.document_id,'00000000-0000-0000-0000-000000000001',null,'delete',null,null,null);
 begin
 perform public.manage_endorsement_copy_v1(e.policy_id,e.document_id,'00000000-0000-0000-0000-000000000001',null,'delete',null,null,null);
 raise exception 'Stale revision accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_COPY_CHANGED' then raise; end if; end;
 replacement:=public.manage_endorsement_copy_v1(e.policy_id,e.document_id,'00000000-0000-0000-0000-000000000001',revision,'replace',path,'replacement.pdf',200);
 if not exists(select 1 from public.policy_endorsement_copy_revisions where id=replacement and storage_path=path) then raise exception 'Replacement missing'; end if;
 if (select to_jsonb(x) from public.policy_endorsements x where id=e.id) is distinct from before_snapshot then raise exception 'History modified'; end if;
 begin
 delete from storage.objects where name=path;
 raise exception 'Replacement evidence deleted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_STORAGE_IMMUTABLE' then raise; end if; end;
 if has_function_privilege('authenticated','public.manage_endorsement_copy_v1(uuid,uuid,uuid,uuid,text,text,text,bigint)','execute') then raise exception 'Client management permission leaked'; end if;
end;$test$;
reset role;


\ir ../migrations/20261208190000_lock_historical_endorsement_copies.sql
set role service_role;
do $test$
declare p_id uuid; old_doc uuid; latest_doc uuid; original_doc uuid; expected uuid;
begin
 select policy_id into p_id from public.policy_endorsements group by policy_id having count(*)>1 limit 1;
 if p_id is null then raise exception 'Sequential endorsement fixture missing'; end if;
 select document_id,original_document_id into old_doc,original_doc from public.policy_endorsements where policy_id=p_id order by created_at,id limit 1;
 select document_id into latest_doc from public.policy_endorsements where policy_id=p_id order by created_at desc,id desc limit 1;
 if old_doc=latest_doc then raise exception 'Historical fixture invalid'; end if;
 foreach old_doc in array array[old_doc,original_doc] loop
 begin
 perform public.manage_endorsement_copy_v1(p_id,old_doc,'00000000-0000-0000-0000-000000000001',null,'delete',null,null,null);
 raise exception 'Historical copy deletion accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_COPY_HISTORICAL' then raise; end if; end;
 begin
 perform public.manage_endorsement_copy_v1(p_id,old_doc,'00000000-0000-0000-0000-000000000001',null,'replace','invalid','invalid.pdf',200);
 raise exception 'Historical copy replacement accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_COPY_HISTORICAL' then raise; end if; end;
 end loop;
 select id into expected from public.policy_endorsement_copy_revisions where source_document_id=latest_doc order by created_at desc,id desc limit 1;
 perform public.manage_endorsement_copy_v1(p_id,latest_doc,'00000000-0000-0000-0000-000000000001',expected,'delete',null,null,null);
end;$test$;
reset role;

\ir ../migrations/20261208200000_all_endorsement_copy_actions.sql
set role service_role;
do $test$
declare p_id uuid; src uuid; rev uuid; new_rev uuid; path text; actor uuid:='00000000-0000-0000-0000-000000000001'; before_history jsonb; before_docs jsonb; other uuid;
begin
 select policy_id into p_id from public.policy_endorsements group by policy_id having count(*)>1 limit 1;
 select jsonb_agg(to_jsonb(e) order by id) into before_history from public.policy_endorsements e where policy_id=p_id;
 select jsonb_agg(to_jsonb(d) order by id) into before_docs from public.policy_documents d where policy_id=p_id;
 for src in select original_document_id from public.policy_endorsements where policy_id=p_id union select document_id from public.policy_endorsements where policy_id=p_id loop
  select id into rev from public.policy_endorsement_copy_revisions where source_document_id=src order by created_at desc,id desc limit 1;
  if not exists(select 1 from public.policy_endorsement_copy_revisions where id=rev and action='delete') then
   rev:=public.manage_endorsement_copy_v1(p_id,src,actor,rev,'delete',null,null,null);
  end if;
  path:='endorsement-copy-revisions/'||p_id||'/'||src||'/'||actor||'/'||gen_random_uuid()||'.pdf';
  insert into storage.objects values('policy-documents',path);
  new_rev:=public.manage_endorsement_copy_v1(p_id,src,actor,rev,'replace',path,'corrected.pdf',200);
  if not exists(select 1 from public.policy_endorsement_copy_revisions where id=new_rev and source_document_id=src and action='replace' and storage_path=path) then raise exception 'Copy replacement not recorded'; end if;
  begin
   perform public.manage_endorsement_copy_v1(p_id,src,actor,rev,'delete',null,null,null);
   raise exception 'Stale copy update accepted';
  exception when raise_exception then if sqlerrm<>'ENDORSEMENT_COPY_CHANGED' then raise; end if; end;
 end loop;
 select document_id into other from public.policy_endorsements where policy_id<>p_id limit 1;
 begin
  perform public.manage_endorsement_copy_v1(p_id,other,actor,null,'delete',null,null,null);
  raise exception 'Cross-policy copy change accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_COPY_DENIED' then raise; end if; end;
 if (select jsonb_agg(to_jsonb(e) order by id) from public.policy_endorsements e where policy_id=p_id) is distinct from before_history then raise exception 'Historical snapshots changed'; end if;
 if (select jsonb_agg(to_jsonb(d) order by id) from public.policy_documents d where policy_id=p_id) is distinct from before_docs then raise exception 'Original evidence metadata changed'; end if;
 if has_function_privilege('authenticated','public.manage_endorsement_copy_v1(uuid,uuid,uuid,uuid,text,text,text,bigint)','EXECUTE') then raise exception 'Client permission leaked'; end if;
end;$test$;
reset role;
