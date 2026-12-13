-- DISPOSABLE CI ONLY. Reconstructed Firebase helper deny-by-default regression.
-- Fabricated JWT claims are NOT signed tokens and never enter production or a live auth gateway.
\set ON_ERROR_STOP on
BEGIN;
-- No customer identity links were imported; the mapping table is intentionally empty.
DO $$
BEGIN
 IF (SELECT count(*) FROM public.customer_firebase_identity_links) <> 0 THEN
   RAISE EXCEPTION 'Expected empty disposable Firebase identity mapping';
 END IF;
 IF has_table_privilege('authenticated','public.customer_firebase_identity_links','SELECT')
    OR has_table_privilege('anon','public.customer_firebase_identity_links','SELECT') THEN
   RAISE EXCEPTION 'Firebase identity table must deny direct client SELECT';
 END IF;
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims',
 '{"iss":"https://securetoken.google.com/insureit-customer-auth","aud":"insureit-customer-auth","role":"authenticated","sub":"synthetic-unmapped-firebase-uid","phone_number":"+919876543210"}',true);
DO $$
DECLARE resolved uuid; allowed boolean;
BEGIN
 SELECT public.customer_firebase_profile_id() INTO resolved;
 SELECT public.customer_firebase_can_read_customer('a0000000-0000-4000-8000-000000000001'::uuid) INTO allowed;
 IF resolved IS NOT NULL OR allowed IS TRUE THEN
    RAISE EXCEPTION 'Unmapped Firebase UID obtained customer authorization';
 END IF;
END;
$$;
-- Wrong issuer and audience must not authorize, even though there are no links.
SELECT set_config('request.jwt.claims',
 '{"iss":"https://untrusted.example.invalid","aud":"not-insureit","role":"authenticated","sub":"synthetic-unmapped-firebase-uid","phone_number":"+919876543210"}',true);
DO $$
BEGIN
 IF public.customer_firebase_profile_id() IS NOT NULL
    OR public.customer_firebase_can_read_customer('a0000000-0000-4000-8000-000000000001'::uuid) IS TRUE THEN
   RAISE EXCEPTION 'Wrong Firebase project/issuer claims authorized';
 END IF;
END;
$$;
-- An absent/malformed claim set must never resolve a customer.
SELECT set_config('request.jwt.claims','{}',true);
DO $$
BEGIN
 IF public.customer_firebase_profile_id() IS NOT NULL
    OR public.customer_firebase_can_read_customer('a0000000-0000-4000-8000-000000000001'::uuid) IS TRUE THEN
   RAISE EXCEPTION 'Empty claims authorized customer access';
 END IF;
END;
$$;
ROLLBACK;
SELECT 'PASS: isolated reconstructed Firebase customer helpers deny unmapped, wrong-issuer and empty claims' AS status;
