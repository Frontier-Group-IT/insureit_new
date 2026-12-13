-- DISPOSABLE CI ONLY: targeted historical Firebase prerequisite reconstruction.
-- DO NOT include this file in supabase/migrations or execute against linked databases.
-- Reviewed from production recorded migrations, without any production user rows.
-- NOT a proof of full production parity. Order: 20261008 phase1, 20261009 phases 2-8,
-- current restrictive DELETE semantics.
\set ON_ERROR_STOP on
BEGIN;
DO $guard$
BEGIN
  IF to_regclass('public.customer_firebase_identity_links') IS NOT NULL THEN
    RAISE EXCEPTION 'VAPT reconstruction collision: Firebase identity link table already exists';
  END IF;
  IF to_regprocedure('public.customer_firebase_profile_id()') IS NOT NULL
     OR to_regprocedure('public.customer_firebase_can_read_customer(uuid)') IS NOT NULL
     OR to_regprocedure('public.customer_canonical_indian_phone(text)') IS NOT NULL THEN
    RAISE EXCEPTION 'VAPT reconstruction collision: Firebase helper already exists';
  END IF;
  IF (SELECT COUNT(*) FROM pg_policies WHERE schemaname='public' AND (
       (tablename='claim_documents' AND policyname IN ('firebase_customer_claim_documents_select','staff_delete_reserved_for_it_super_user'))
       OR (tablename='policy_documents' AND policyname IN ('firebase_customer_policy_documents_select','staff_delete_reserved_for_it_super_user'))
       OR (tablename='claims' AND policyname='firebase_customer_claims_select')
       OR (tablename='claim_document_verifications' AND policyname='staff_delete_reserved_for_it_super_user'))) <> 0 THEN
    RAISE EXCEPTION 'VAPT reconstruction collision: critical policies already exist';
  END IF;
END
$guard$;

-- Historical phase 1: original approved Firebase identity link, no customer data.
CREATE TABLE public.customer_firebase_identity_links (
  firebase_project_id text NOT NULL,
  firebase_uid text NOT NULL,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  verified_phone_at_approval text NOT NULL,
  approved_at timestamptz,
  is_approved boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (firebase_project_id, firebase_uid),
  CONSTRAINT customer_firebase_identity_one_profile UNIQUE (profile_id),
  CONSTRAINT customer_firebase_uid_nonempty CHECK (length(trim(firebase_uid)) BETWEEN 1 AND 128),
  CONSTRAINT customer_firebase_phone_e164 CHECK (verified_phone_at_approval ~ '^[+]91[6-9][0-9]{9}$'),
  CONSTRAINT customer_firebase_active_requires_approval CHECK (
    NOT is_active OR (is_approved AND approved_at IS NOT NULL)
  )
);
ALTER TABLE public.customer_firebase_identity_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_firebase_identity_links FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.customer_firebase_identity_links FROM PUBLIC, anon, authenticated;

-- Phase 5 final canonical phone and resolver, following phases 2 and 3.
CREATE FUNCTION public.customer_canonical_indian_phone(p_phone text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path=''
AS $phone$
  SELECT CASE WHEN regexp_replace(p_phone,'[^0-9]','','g') ~ '^(91)?[6-9][0-9]{9}$'
    THEN '+91' || right(regexp_replace(p_phone,'[^0-9]','','g'),10)
    ELSE NULL END
$phone$;
REVOKE ALL ON FUNCTION public.customer_canonical_indian_phone(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.customer_canonical_indian_phone(text) TO authenticated;

CREATE FUNCTION public.customer_firebase_profile_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $profile$
  SELECT l.profile_id FROM public.customer_firebase_identity_links l
  JOIN public.profiles p ON p.id=l.profile_id
  WHERE auth.jwt()->>'iss'='https://securetoken.google.com/insureit-customer-auth'
    AND auth.jwt()->>'aud'='insureit-customer-auth'
    AND auth.jwt()->>'role'='authenticated'
    AND nullif(auth.jwt()->>'sub','')=l.firebase_uid
    AND l.firebase_project_id='insureit-customer-auth'
    AND l.verified_phone_at_approval=auth.jwt()->>'phone_number'
    AND l.verified_phone_at_approval=public.customer_canonical_indian_phone(p.phone)
    AND l.is_active AND l.is_approved AND l.approved_at IS NOT NULL
    AND p.is_active AND p.role::text='customer'
  LIMIT 1
$profile$;
REVOKE ALL ON FUNCTION public.customer_firebase_profile_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.customer_firebase_profile_id() TO authenticated;

-- Phase 4: scoped read helper and claim SELECT, derived from recorded source.
CREATE FUNCTION public.customer_firebase_can_read_customer(p_customer_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $scope$
 SELECT p_customer_id IS NOT NULL
 AND public.customer_firebase_profile_id() IS NOT NULL
 AND EXISTS (
   SELECT 1 FROM public.customers c
   WHERE c.id=p_customer_id
     AND (
       c.profile_id=public.customer_firebase_profile_id()
       OR EXISTS (SELECT 1 FROM public.customer_memberships m
          WHERE m.customer_id=c.id
          AND m.profile_id=public.customer_firebase_profile_id()
          AND m.status='active')
     )
 )
$scope$;
REVOKE ALL ON FUNCTION public.customer_firebase_can_read_customer(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.customer_firebase_can_read_customer(uuid) TO authenticated;
CREATE POLICY firebase_customer_claims_select ON public.claims
  FOR SELECT TO authenticated
  USING (public.customer_firebase_can_read_customer(customer_id));

-- Reproduce the recorded phase 4 policies-parent SELECT prerequisite:
-- policy_documents SELECT checks a parent policies row through RLS.
CREATE POLICY firebase_customer_policies_select ON public.policies
  FOR SELECT TO authenticated
  USING (public.customer_firebase_can_read_customer(customer_id));

-- Phase 6 exact claim/customer relationship required for the document read.
CREATE POLICY firebase_customer_claim_documents_select
ON public.claim_documents FOR SELECT TO authenticated
USING (
  public.customer_firebase_can_read_customer(customer_id)
  AND EXISTS (
    SELECT 1 FROM public.claims c
    WHERE c.id = claim_id AND c.customer_id = claim_documents.customer_id
  )
);
-- Phase 8, policy-document read via scoped policy parent.
CREATE POLICY firebase_customer_policy_documents_select
ON public.policy_documents FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.policies p
  WHERE p.id = policy_documents.policy_id
    AND public.customer_firebase_can_read_customer(p.customer_id)
));

-- Current production restrictive DELETE semantics for the three priority tables.
CREATE POLICY staff_delete_reserved_for_it_super_user ON public.claim_documents
 AS RESTRICTIVE FOR DELETE TO authenticated
 USING ((SELECT auth.uid()) IS NOT NULL
    AND (SELECT public.current_app_role()) = 'it_super_user'::public.app_role);
CREATE POLICY staff_delete_reserved_for_it_super_user ON public.policy_documents
 AS RESTRICTIVE FOR DELETE TO authenticated
 USING ((SELECT auth.uid()) IS NOT NULL
    AND (SELECT public.current_app_role()) = 'it_super_user'::public.app_role);
CREATE POLICY staff_delete_reserved_for_it_super_user ON public.claim_document_verifications
 AS RESTRICTIVE FOR DELETE TO authenticated
 USING ((SELECT auth.uid()) IS NOT NULL
    AND (SELECT public.current_app_role()) = 'it_super_user'::public.app_role);

DO $check$
DECLARE n int;
BEGIN
  SELECT COUNT(*) INTO n FROM pg_policies
  WHERE schemaname='public' AND roles='{authenticated}'::name[]
    AND ((tablename='claim_documents' AND policyname='firebase_customer_claim_documents_select' AND cmd='SELECT' AND permissive='PERMISSIVE')
      OR (tablename='policy_documents' AND policyname='firebase_customer_policy_documents_select' AND cmd='SELECT' AND permissive='PERMISSIVE')
      OR (tablename='claims' AND policyname='firebase_customer_claims_select' AND cmd='SELECT' AND permissive='PERMISSIVE')
      OR (tablename IN ('claim_documents','policy_documents','claim_document_verifications')
          AND policyname='staff_delete_reserved_for_it_super_user' AND cmd='DELETE' AND permissive='RESTRICTIVE'));
  IF n<>6 THEN RAISE EXCEPTION 'DISPOSABLE PARITY NO-GO: expected 6 policy mode identities, got %',n; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='policies'
    AND policyname='firebase_customer_policies_select'
    AND cmd='SELECT' AND permissive='PERMISSIVE'
    AND roles='{authenticated}'::name[]) THEN
      RAISE EXCEPTION 'DISPOSABLE PARITY NO-GO: parent policy customer SELECT missing';
  END IF;
  IF EXISTS (SELECT 1 FROM public.customer_firebase_identity_links) THEN
    RAISE EXCEPTION 'DISPOSABLE PARITY NO-GO: expected zero Firebase identity records';
  END IF;
END
$check$;
COMMIT;
SELECT 'PASS: isolated priority Firebase identity prerequisites and six policy identities reconstructed; full parity NOT CERTIFIED' AS status;
