\set ON_ERROR_STOP on
-- Disposable PostgreSQL only. No production data or customer identifiers.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE TABLE public.profiles(id uuid PRIMARY KEY,role text,is_active boolean);
CREATE TABLE public.policy_intake_requests(
 id uuid PRIMARY KEY,intake_number text,status text,processing_lane text,
 assigned_to_profile_id uuid,final_policy_id uuid,finalized_by_profile_id uuid,
 finalized_at timestamptz,attention_reason text,updated_at timestamptz,
 storage_bucket text,storage_path text,ocr_fields jsonb);
CREATE TABLE public.policy_intake_ai_processing_queue(
 intake_id uuid,document_id uuid,state text,extraction_fingerprint text,exception_codes text[]);
CREATE TABLE public.policy_intake_documents(
 id uuid PRIMARY KEY,intake_id uuid,is_current boolean,storage_bucket text,storage_path text);
CREATE TABLE public.customers(id uuid PRIMARY KEY,company_name text,contact_name text);
CREATE TABLE public.insurance_companies(id uuid PRIMARY KEY,name text);
CREATE TABLE public.vehicles(id uuid PRIMARY KEY,chassis_no text,engine_no text);
CREATE TABLE public.policies(
 id uuid PRIMARY KEY,customer_id uuid,vehicle_id uuid,insurance_company_id uuid,
 policy_no_normalized text,start_date date,end_date date,issuance_date date,status text,
 premium_amount numeric);
CREATE TABLE public.policy_documents(
 id uuid PRIMARY KEY,policy_id uuid,storage_bucket text,storage_path text,document_type text);
CREATE TABLE public.policy_premium_details(id uuid PRIMARY KEY,policy_id uuid,net_premium numeric);
CREATE FUNCTION public._effective_privileged_rpc_access(p_actor uuid,p_key text) RETURNS text
 LANGUAGE sql STABLE AS $$
 SELECT CASE WHEN EXISTS(SELECT 1 FROM public.profiles
 WHERE id=p_actor AND role='it_super_user' AND is_active)
 AND p_key IN ('create_policies','finalize_policy_intakes') THEN 'approve' ELSE 'none' END $$;
INSERT INTO public.profiles VALUES('44444444-4444-4444-8444-444444444444','it_super_user',true),('55555555-5555-4555-8555-555555555555','viewer',true);
INSERT INTO public.insurance_companies VALUES
 ('33333333-3333-4333-8333-333333333333','Synthetic Insurance A'),
 ('66666666-6666-4666-8666-666666666666','Synthetic Insurance B');
INSERT INTO public.customers VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Synthetic Insured A',null),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Synthetic Insured B',null);
INSERT INTO public.vehicles VALUES
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','SYNTHCHASSIS001','SYNTHENGINE001'),
 ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','SYNTHCHASSIS002','SYNTHENGINE002');
INSERT INTO public.policies VALUES
 ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc','33333333-3333-4333-8333-333333333333',
  'SYNTHPOLICY001','2026-10-01','2027-09-30','2026-09-29','active',12000),
 ('ffffffff-ffff-4fff-8fff-ffffffffffff','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd','66666666-6666-4666-8666-666666666666',
  'SYNTHPOLICY002','2026-11-01','2027-10-31','2026-10-30','active',24000);
INSERT INTO public.policy_documents VALUES
 ('10000000-0000-4000-8000-000000000001','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  'policy-documents','canonical/synth-a.pdf','policy_copy'),
 ('10000000-0000-4000-8000-000000000002','ffffffff-ffff-4fff-8fff-ffffffffffff',
  'policy-documents','canonical/synth-b.pdf','policy_copy');
INSERT INTO public.policy_premium_details VALUES
 ('20000000-0000-4000-8000-000000000001','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',12000),
 ('20000000-0000-4000-8000-000000000002','ffffffff-ffff-4fff-8fff-ffffffffffff',24000);
INSERT INTO public.policy_intake_requests VALUES
 ('11111111-1111-4111-8111-111111111111','PIR-261124-90C2DE','in_review','manual',
 '44444444-4444-4444-8444-444444444444',null,null,null,'duplicate_exact',
 now(),'policy-documents','intakes/synth-a.pdf',
 '[{"key":"policy_number","value":"SYNTH POLICY 001"},
 {"key":"insurer_name","value":"Synthetic Insurance A"},
 {"key":"insured_name","value":"Synthetic Insured A"},
 {"key":"vehicle_chassis_number","value":"SYNTHCHASSIS001"},
 {"key":"vehicle_engine_number","value":"SYNTHENGINE001"},
 {"key":"policy_start_date","value":"2026-10-01"},
 {"key":"policy_end_date","value":"2027-09-30"},
 {"key":"policy_issuance_date","value":"2026-09-29"}]'),
 ('22222222-2222-4222-8222-222222222222','PIR-261121-C4AE25','in_review','manual',
 '44444444-4444-4444-8444-444444444444',null,null,null,'duplicate_exact',
 now(),'policy-documents','intakes/synth-b.pdf',
 '[{"key":"policy_number","value":"SYNTH POLICY 002"},
 {"key":"insurer_name","value":"Synthetic Insurance B"},
 {"key":"insured_name","value":"Synthetic Insured B"},
 {"key":"vehicle_chassis_number","value":"SYNTHCHASSIS002"},
 {"key":"vehicle_engine_number","value":"SYNTHENGINE002"},
 {"key":"policy_start_date","value":"2026-11-01"},
 {"key":"policy_end_date","value":"2027-10-31"},
 {"key":"policy_issuance_date","value":"2026-10-30"}]');
INSERT INTO public.policy_intake_documents VALUES
 ('30000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111',true,'policy-documents','intakes/synth-a.pdf'),
 ('30000000-0000-4000-8000-000000000002','22222222-2222-4222-8222-222222222222',true,'policy-documents','intakes/synth-b.pdf');
INSERT INTO public.policy_intake_ai_processing_queue VALUES
 ('11111111-1111-4111-8111-111111111111','30000000-0000-4000-8000-000000000001','verified',repeat('a',64),ARRAY[]::text[]),
 ('22222222-2222-4222-8222-222222222222','30000000-0000-4000-8000-000000000002','verified',repeat('b',64),ARRAY[]::text[]);
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO service_role;
GRANT UPDATE ON public.policy_intake_requests,public.policy_intake_ai_processing_queue,
 public.policy_intake_documents,public.policies TO service_role;
