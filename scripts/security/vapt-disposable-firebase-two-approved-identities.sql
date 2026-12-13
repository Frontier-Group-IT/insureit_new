-- DISPOSABLE CI ONLY: two approved synthetic Firebase identity fixtures, always ROLLBACK.
-- Uses actual reconstructed production-derived customer profile/scope helper definitions.
-- Does NOT test token signature verification; SQL sets fabricated request.jwt.claims.
\set ON_ERROR_STOP on
BEGIN;

-- Fixture UUIDs are fixed synthetic values, never copied from production.
INSERT INTO auth.users(id,email,aud,role)
VALUES
 ('a1000000-0000-4000-8000-000000000001','synthetic-a@vapt.invalid','authenticated','authenticated'),
 ('b1000000-0000-4000-8000-000000000002','synthetic-b@vapt.invalid','authenticated','authenticated')
ON CONFLICT(id) DO NOTHING;

INSERT INTO public.profiles(id,full_name,role,phone,is_active)
VALUES
 ('a1000000-0000-4000-8000-000000000001','VAPT Synthetic A','customer','+919876543201',true),
 ('b1000000-0000-4000-8000-000000000002','VAPT Synthetic B','customer','+919876543202',true)
ON CONFLICT(id) DO UPDATE SET
 full_name=EXCLUDED.full_name,role=EXCLUDED.role,phone=EXCLUDED.phone,is_active=EXCLUDED.is_active;

INSERT INTO public.customers(id,customer_code,contact_name,phone,profile_id)
VALUES
 ('a2000000-0000-4000-8000-000000000001','VAPT-SYN-A','Synthetic Customer A','+919876543201','a1000000-0000-4000-8000-000000000001'),
 ('b2000000-0000-4000-8000-000000000002','VAPT-SYN-B','Synthetic Customer B','+919876543202','b1000000-0000-4000-8000-000000000002');

INSERT INTO public.customer_firebase_identity_links
 (firebase_project_id,firebase_uid,profile_id,verified_phone_at_approval,approved_at,is_approved,is_active)
VALUES
 ('insureit-customer-auth','a5000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','+919876543201',now(),true,true),
 ('insureit-customer-auth','b5000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000002','+919876543202',now(),true,true);

-- Claim rows require a customer-linked vehicle. Use throwaway synthetic vehicles.
INSERT INTO public.vehicles(id,customer_id,vehicle_no,vehicle_type)
VALUES
 ('a4000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','SYN-VAPT-A','car'),
 ('b4000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','SYN-VAPT-B','car');

-- Real table RLS test uses two synthetic claims linked to the two synthetic customers.
INSERT INTO public.claims(id,claim_no,customer_id,vehicle_id)
VALUES
 ('a3000000-0000-4000-8000-000000000001','VAPT-SYN-CLAIM-A','a2000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001'),
 ('b3000000-0000-4000-8000-000000000002','VAPT-SYN-CLAIM-B','b2000000-0000-4000-8000-000000000002','b4000000-0000-4000-8000-000000000002');

-- Two valid document rows plus an intentionally inconsistent B-document/A-claim row.
-- The third record isolates legacy permissive-policy OR behavior.
INSERT INTO public.claim_documents(id,claim_id,customer_id,document_type,file_name,storage_path)
VALUES
 ('a6000000-0000-4000-8000-000000000001','a3000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','synthetic','vapt-a.pdf','vapt/synthetic-a.pdf'),
 ('b6000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','synthetic','vapt-b.pdf','vapt/synthetic-b.pdf'),
 ('b6000000-0000-4000-8000-000000000003','a3000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000002','synthetic','vapt-mismatch.pdf','vapt/synthetic-mismatch.pdf');

-- Two synthetic insurer policies and document copies, all transaction-rolled-back.
INSERT INTO public.insurance_companies(id,name)
VALUES ('c1000000-0000-4000-8000-000000000001','VAPT Synthetic Insurer');
INSERT INTO public.policies(id,customer_id,vehicle_id,insurance_company_id,policy_no,policy_type,start_date,end_date)
VALUES
 ('a7000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','VAPT-SYN-POL-A','motor','2026-12-01','2027-11-30'),
 ('b7000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','b4000000-0000-4000-8000-000000000002','c1000000-0000-4000-8000-000000000001','VAPT-SYN-POL-B','motor','2026-12-01','2027-11-30');
INSERT INTO public.policy_documents(id,policy_id,file_name,storage_path)
VALUES
 ('a8000000-0000-4000-8000-000000000001','a7000000-0000-4000-8000-000000000001','vapt-a.pdf','vapt/synthetic-pol-a.pdf'),
 ('b8000000-0000-4000-8000-000000000002','b7000000-0000-4000-8000-000000000002','vapt-b.pdf','vapt/synthetic-pol-b.pdf');

-- Synthetic Storage *metadata* only: no byte uploads or signed URLs.
-- Object names use the real customer/claim path format for claim-documents.
-- This only evaluates actual storage.objects RLS, not the Storage HTTP API.
INSERT INTO storage.objects(id,bucket_id,name)
VALUES
 ('a9000000-0000-4000-8000-000000000001','claim-documents','a2000000-0000-4000-8000-000000000001/a3000000-0000-4000-8000-000000000001/vapt-syn-a.pdf'),
 ('b9000000-0000-4000-8000-000000000002','claim-documents','b2000000-0000-4000-8000-000000000002/b3000000-0000-4000-8000-000000000002/vapt-syn-b.pdf');

DO $fixture$
BEGIN
 IF (SELECT count(*) FROM public.customer_firebase_identity_links)<>2 THEN
   RAISE EXCEPTION 'VAPT fixture must contain exactly two synthetic identity links';
 END IF;
END
$fixture$;

-- Match only read-only table grants confirmed through production metadata.
-- These temporary test GRANTs roll back together with synthetic fixtures; actual RLS
-- still decides rows. The Firebase identity-link table remains inaccessible directly.
GRANT SELECT ON public.profiles,public.customers,public.customer_memberships,
  public.claims,public.claim_documents,public.policy_documents,public.vehicles,
  public.policies TO authenticated;
-- Production-effective authenticated EXECUTE privileges on both legacy claim-scope helpers.
-- The full-migration replay does not reproduce these grants; this transactional
-- fixture mimics verified production grants without changing the baseline.
GRANT EXECUTE ON FUNCTION public.can_access_customer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_customer(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_claim_portal_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_claim(uuid) TO authenticated;
GRANT SELECT ON storage.objects TO authenticated;
-- Exact additional PostgreSQL SELECT prerequisites observed in production's
-- global storage.objects SELECT policy family; isolated fixtures roll them back.
GRANT SELECT ON public.customer_onboarding_applications,
 public.customer_onboarding_documents,
 public.posp_misp_import_row_documents,
 public.support_tickets TO authenticated;
-- These function signatures and authenticated EXECUTE grants were confirmed
-- read-only in production. They are not created or granted persistently.
GRANT EXECUTE ON FUNCTION public.can_manage_posp_misp_onboarding() TO authenticated;
GRANT EXECUTE ON FUNCTION public.partner_app_can_read_registration_document_object(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.exchange_can_read_listing_media(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.partner_app_policy_document_storage_in_scope(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.partner_app_claim_in_scope(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_full_business_data() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_operations_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_customer_via_intermediary(uuid,uuid) TO authenticated;

-- Explicit fail-fast check of known production claims RLS dependencies. A
-- reconstructed policy alone is insufficient if SQL grants differ from prod.
DO $grants$
BEGIN
 IF NOT has_table_privilege('authenticated','public.claims','SELECT')
    OR NOT has_table_privilege('authenticated','public.customer_memberships','SELECT')
    OR NOT has_function_privilege('authenticated','public.can_access_customer(uuid)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.can_access_customer(uuid,uuid)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.is_claim_portal_user()','EXECUTE')
 THEN RAISE EXCEPTION 'TEST PRECHECK NO-GO: authenticated claim-policy privileges not aligned with production'; END IF;
END
$grants$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims',
 '{"iss":"https://securetoken.google.com/insureit-customer-auth","aud":"insureit-customer-auth","role":"authenticated","sub":"a5000000-0000-4000-8000-000000000001","phone_number":"+919876543201"}',true);
DO $verify_a$
BEGIN
 IF (SELECT count(*) FROM storage.objects WHERE id='b9000000-0000-4000-8000-000000000002')<>0
 OR (SELECT count(*) FROM public.policy_documents WHERE id='a8000000-0000-4000-8000-000000000001')<>1
 OR (SELECT count(*) FROM public.policy_documents WHERE id='b8000000-0000-4000-8000-000000000002')<>0
 OR (SELECT count(*) FROM public.claim_documents WHERE id='a6000000-0000-4000-8000-000000000001')<>1
 OR (SELECT count(*) FROM public.claim_documents WHERE id IN ('b6000000-0000-4000-8000-000000000002','b6000000-0000-4000-8000-000000000003'))<>0
 OR (SELECT count(*) FROM public.claims WHERE id='a3000000-0000-4000-8000-000000000001')<>1
 OR (SELECT count(*) FROM public.claims WHERE id='b3000000-0000-4000-8000-000000000002')<>0
 OR public.customer_firebase_profile_id() IS DISTINCT FROM 'a1000000-0000-4000-8000-000000000001'::uuid
 OR public.customer_firebase_can_read_customer('a2000000-0000-4000-8000-000000000001') IS DISTINCT FROM true
 OR public.customer_firebase_can_read_customer('b2000000-0000-4000-8000-000000000002') IS DISTINCT FROM false
 THEN RAISE EXCEPTION 'Customer A positive/negative customer-scope test failed'; END IF;
END
$verify_a$;

SELECT set_config('request.jwt.claims',
 '{"iss":"https://securetoken.google.com/insureit-customer-auth","aud":"insureit-customer-auth","role":"authenticated","sub":"b5000000-0000-4000-8000-000000000002","phone_number":"+919876543202"}',true);
DO $verify_b$
BEGIN
 IF (SELECT count(*) FROM storage.objects WHERE id='a9000000-0000-4000-8000-000000000001')<>0
 OR (SELECT count(*) FROM public.policy_documents WHERE id='b8000000-0000-4000-8000-000000000002')<>1
 OR (SELECT count(*) FROM public.policy_documents WHERE id='a8000000-0000-4000-8000-000000000001')<>0
 OR (SELECT count(*) FROM public.claim_documents WHERE id='b6000000-0000-4000-8000-000000000002')<>1
 OR (SELECT count(*) FROM public.claim_documents WHERE id IN ('a6000000-0000-4000-8000-000000000001','b6000000-0000-4000-8000-000000000003'))<>0
 OR (SELECT count(*) FROM public.claims WHERE id='b3000000-0000-4000-8000-000000000002')<>1
 OR (SELECT count(*) FROM public.claims WHERE id='a3000000-0000-4000-8000-000000000001')<>0
 OR public.customer_firebase_profile_id() IS DISTINCT FROM 'b1000000-0000-4000-8000-000000000002'::uuid
 OR public.customer_firebase_can_read_customer('b2000000-0000-4000-8000-000000000002') IS DISTINCT FROM true
 OR public.customer_firebase_can_read_customer('a2000000-0000-4000-8000-000000000001') IS DISTINCT FROM false
 THEN RAISE EXCEPTION 'Customer B positive/negative customer-scope test failed'; END IF;
END
$verify_b$;

-- Known UID with wrong verified phone must fail to resolve.
SELECT set_config('request.jwt.claims',
 '{"iss":"https://securetoken.google.com/insureit-customer-auth","aud":"insureit-customer-auth","role":"authenticated","sub":"a5000000-0000-4000-8000-000000000001","phone_number":"+919876543202"}',true);
DO $verify_phone$
BEGIN
 IF public.customer_firebase_profile_id() IS NOT NULL OR
    public.customer_firebase_can_read_customer('a2000000-0000-4000-8000-000000000001') IS TRUE
 THEN RAISE EXCEPTION 'Wrong phone unexpectedly authorized'; END IF;
END
$verify_phone$;
ROLLBACK;
SELECT 'PASS: approved synthetic A/B Firebase profile resolver and cross-customer scope denial, rolled back' AS result;
