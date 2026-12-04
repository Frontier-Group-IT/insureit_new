-- Catalog-only prerequisite inspection for reconstructing Firebase customer RLS.
-- Prints object existence and function identity only. Never reads user/identity rows.
WITH dependencies(kind,name) AS (
 VALUES
 ('relation','public.customer_firebase_identity_links'),
 ('relation','public.profiles'),
 ('relation','public.customers'),
 ('relation','public.customer_memberships'),
 ('relation','public.claims'),
 ('relation','public.claim_documents'),
 ('relation','public.policy_documents'),
 ('relation','public.claim_document_verifications'),
 ('function','public.customer_firebase_profile_id()'),
 ('function','public.customer_firebase_can_read_customer(uuid)'),
 ('function','public.customer_canonical_indian_phone(text)'),
 ('function','public.current_app_role()'),
 ('function','public.is_claim_portal_user()')
)
SELECT kind,name,
 CASE WHEN kind='relation' THEN to_regclass(name) IS NOT NULL
 ELSE to_regprocedure(name) IS NOT NULL END AS present
FROM dependencies
ORDER BY kind,name;
