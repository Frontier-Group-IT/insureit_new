\set ON_ERROR_STOP on
-- Disposable synthetic PostgreSQL only; no actual vehicle ownership writes.
CREATE ROLE anon NOLOGIN;CREATE ROLE authenticated NOLOGIN;CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE TABLE public.profiles(id uuid PRIMARY KEY,role text,is_active boolean);
CREATE TABLE public.policy_intake_requests(id uuid PRIMARY KEY,intake_number text,status text,final_policy_id uuid,assigned_to_profile_id uuid,storage_bucket text,storage_path text,ocr_fields jsonb);
CREATE TABLE public.policy_intake_ai_processing_queue(intake_id uuid,document_id uuid,extraction_fingerprint text,state text,parser_id text,checks_passed integer,exception_codes text[]);
CREATE TABLE public.policy_intake_documents(id uuid PRIMARY KEY,intake_id uuid,is_current boolean,storage_bucket text,storage_path text);
CREATE TABLE public.policy_intake_ai_auto_booking_attempts(intake_id uuid,document_id uuid,extraction_fingerprint text,state text,failure_code text,finished_at timestamptz,policy_id uuid);
CREATE TABLE public.customers(id uuid PRIMARY KEY,company_name text,contact_name text);
CREATE TABLE public.vehicles(id uuid PRIMARY KEY,customer_id uuid,chassis_no text);
CREATE TABLE public.policies(id uuid PRIMARY KEY,policy_no_normalized text);
CREATE FUNCTION public._effective_privileged_rpc_access(p_actor uuid,p_key text) RETURNS text
 LANGUAGE sql STABLE AS $$ SELECT CASE WHEN p_key IN ('review_policy_intakes','manage_system','finalize_policy_intakes','create_policies')
 AND EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND is_active AND role='it_super_user')
 THEN 'approve' ELSE 'none' END $$;
INSERT INTO public.profiles VALUES ('44444444-4444-4444-8444-444444444444','it_super_user',true),
('55555555-5555-4555-8555-555555555555','viewer',true);
INSERT INTO public.customers VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Incumbent Master',null),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Synthetic Source Owner',null);
INSERT INTO public.vehicles VALUES
('cccccccc-cccc-4ccc-8ccc-ccccccccccc1','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','SYNTHCHASSIS001'),
('cccccccc-cccc-4ccc-8ccc-ccccccccccc2','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','SYNTHCHASSIS002'),
('cccccccc-cccc-4ccc-8ccc-ccccccccccc3','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','SYNTHCHASSIS003');
INSERT INTO public.policy_intake_requests VALUES
('11111111-1111-4111-8111-111111111111','PIR-261202-8E1C54','in_review',null,null,'policy-documents','private/a.pdf',
'[{"key":"insured_name","value":"Synthetic Source Owner"},{"key":"vehicle_chassis_number","value":"SYNTHCHASSIS001"},{"key":"policy_number","value":"SYNTH-8E1C54-1"}]'),
('22222222-2222-4222-8222-222222222222','PIR-261127-863F68','in_review',null,'44444444-4444-4444-8444-444444444444','policy-documents','private/b.pdf',
'[{"key":"insured_name","value":"Synthetic Source Owner"},{"key":"vehicle_chassis_number","value":"SYNTHCHASSIS002"}]'),
('33333333-3333-4333-8333-333333333333','PIR-261127-7222F7','in_review',null,'44444444-4444-4444-8444-444444444444','policy-documents','private/c.pdf',
'[{"key":"insured_name","value":"Synthetic Source Owner"},{"key":"vehicle_chassis_number","value":"SYNTHCHASSIS003"}]');
INSERT INTO public.policy_intake_documents VALUES
('dddddddd-dddd-4ddd-8ddd-dddddddddd01','11111111-1111-4111-8111-111111111111',true,'policy-documents','private/a.pdf'),
('dddddddd-dddd-4ddd-8ddd-dddddddddd02','22222222-2222-4222-8222-222222222222',true,'policy-documents','private/b.pdf'),
('dddddddd-dddd-4ddd-8ddd-dddddddddd03','33333333-3333-4333-8333-333333333333',true,'policy-documents','private/c.pdf');
INSERT INTO public.policy_intake_ai_processing_queue VALUES
('11111111-1111-4111-8111-111111111111','dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64),'verified','icici_3005_n8n_native_pdf',13,ARRAY[]::text[]),
('22222222-2222-4222-8222-222222222222','dddddddd-dddd-4ddd-8ddd-dddddddddd02',repeat('b',64),'verified','icici_3005_n8n_native_pdf',13,ARRAY[]::text[]),
('33333333-3333-4333-8333-333333333333','dddddddd-dddd-4ddd-8ddd-dddddddddd03',repeat('c',64),'verified','icici_3005_n8n_native_pdf',13,ARRAY[]::text[]);
INSERT INTO public.policy_intake_ai_auto_booking_attempts VALUES
('11111111-1111-4111-8111-111111111111','dddddddd-dddd-4ddd-8ddd-dddddddddd01',repeat('a',64),'review_required','vehicle_ownership',now(),null),
('22222222-2222-4222-8222-222222222222','dddddddd-dddd-4ddd-8ddd-dddddddddd02',repeat('b',64),'review_required','vehicle_ownership',now(),null),
('33333333-3333-4333-8333-333333333333','dddddddd-dddd-4ddd-8ddd-dddddddddd03',repeat('c',64),'review_required','vehicle_ownership',now(),null);
ALTER TABLE public.policy_intake_requests ADD COLUMN processing_lane text NOT NULL DEFAULT 'automation';
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO service_role;
GRANT INSERT ON public.policies TO service_role; -- only synthetic finalizer/duplicate tests
GRANT UPDATE ON public.policy_intake_requests,public.policy_intake_ai_processing_queue,public.policy_intake_documents,public.vehicles TO service_role;
