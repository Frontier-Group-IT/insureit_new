\set ON_ERROR_STOP on
create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls; -- Supabase service_role privilege; fixture never connects to production.
create table public.policy_intake_requests(id uuid primary key,intake_number text,status text,policy_type text,processing_lane text,assigned_to_profile_id uuid,final_policy_id uuid,storage_bucket text,storage_path text,ocr_fields jsonb);
create table public.policy_intake_ai_processing_queue(intake_id uuid,document_id uuid,extraction_fingerprint text,state text,parser_id text,checks_passed int,exception_codes text[]);
create table public.policy_intake_documents(id uuid primary key,intake_id uuid,is_current boolean,storage_bucket text,storage_path text);
create table public.policy_intake_onboarding_drafts(intake_id uuid,revision int,draft_payload jsonb);
create table public.policy_intake_ai_auto_booking_attempts(intake_id uuid,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,state text,failure_code text,finished_at timestamptz,policy_id uuid);
create table public.policy_intake_ai_tata_bh_repair_attempts(intake_id uuid primary key,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,state text,failure_code text,finished_at timestamptz,policy_id uuid);
create table public.policies(policy_no_normalized text);
create table public.vehicles(vehicle_no_normalized text);
grant usage on schema public to service_role;
grant select on all tables in schema public to service_role;
grant update on public.policy_intake_requests to service_role; -- required by SELECT ... FOR UPDATE; does not perform update.
grant update on public.policy_intake_onboarding_drafts to service_role;
insert into public.policy_intake_requests values('11111111-1111-4111-8111-111111111111','PIR-261201-8D0360','in_review','motor','automation',null,null,'policy-documents','intakes/synthetic-tata.pdf','[{"key":"vehicle_registration_status","value":"registered"},{"key":"vehicle_registration_number","value":"25 BH 1812 T"},{"key":"policy_issuance_date","value":"2026-11-30"}]');
insert into public.policy_intake_documents values('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',true,'policy-documents','intakes/synthetic-tata.pdf');
insert into public.policy_intake_ai_processing_queue values('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222',repeat('a',64),'verified','tata_aig_private_car_saod_n8n_native_pdf',18,array[]::text[]);
insert into public.policy_intake_onboarding_drafts values('11111111-1111-4111-8111-111111111111',1,'{"registrationMode":"registered","registrationNo":"","issuanceDate":"2026-11-30","policyNo":"TATA-TEST-001","insuredName":"Synthetic Customer","phoneNo":"9876543210","chassisNo":"SYNTH123456789","engineNo":"SYNTH987654321","insurerId":"33333333-3333-4333-8333-333333333333","validFrom":"2026-12-16","validUpto":"2027-12-15","policyProduct":"SAOD","vehicleClass":"PCP","od":"1000","tp":"0","cpa":"0"}');
insert into public.policy_intake_ai_auto_booking_attempts values('11111111-1111-4111-8111-111111111111','44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),'review_required','canonical_booking_review',now(),null);
insert into public.policy_intake_ai_tata_bh_repair_attempts values('11111111-1111-4111-8111-111111111111','44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',repeat('a',64),'review_required','extraction_review',now(),null);
