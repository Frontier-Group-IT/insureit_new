-- Read-only catalog metadata for security-critical claim/customer policy parity.
-- No predicates, tenant data, JWTs, credentials or Storage objects are returned.
SELECT c.relname AS table_name,
       c.relrowsecurity AS rls_enabled,
       p.policyname AS policy_name,
       p.cmd AS command,
       p.permissive AS mode,
       p.roles::text AS roles
FROM pg_class c
JOIN pg_namespace n ON n.oid=c.relnamespace
LEFT JOIN pg_policies p ON p.schemaname='public' AND p.tablename=c.relname
WHERE n.nspname='public' AND c.relkind IN ('r','p')
 AND c.relname IN ('claim_documents','policy_documents','claims','customers','claim_document_verifications')
 AND (
   p.policyname='staff_delete_reserved_for_it_super_user'
   OR p.policyname LIKE 'firebase_customer_%'
   OR p.policyname IS NULL
 )
ORDER BY c.relname,p.policyname;
