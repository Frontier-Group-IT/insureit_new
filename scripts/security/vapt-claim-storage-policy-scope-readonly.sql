-- READ-ONLY VAPT inspection: claim-documents Storage SELECT policy metadata.
-- Does not read storage.objects rows, files, URLs, keys, JWTs or customer data.
SELECT p.policyname,p.cmd,p.permissive,p.roles::text AS roles,
  p.qual LIKE '%is_claim_portal_user()%' AS uses_claim_portal_helper,
  p.qual LIKE '%partner_app_claim_in_scope%' AS uses_partner_claim_scope,
  p.qual LIKE '%can_access_customer%' AS uses_customer_scope,
  p.qual LIKE '%claim_id%' OR p.qual LIKE '%claim_documents%' AS refers_to_claim_relationship,
  md5(coalesce(p.qual,'')) AS predicate_digest
FROM pg_policies p
WHERE p.schemaname='storage' AND p.tablename='objects'
  AND p.cmd='SELECT'
  AND coalesce(p.qual,'') LIKE '%claim-documents%'
ORDER BY p.policyname;

SELECT b.id,b.public,b.file_size_limit
FROM storage.buckets b WHERE b.id='claim-documents';

SELECT has_table_privilege('anon','storage.objects','SELECT') AS anon_table_grant,
 has_table_privilege('authenticated','storage.objects','SELECT') AS authenticated_table_grant,
 has_function_privilege('anon','public.is_claim_portal_user()','EXECUTE') AS anon_helper_grant,
 has_function_privilege('authenticated','public.is_claim_portal_user()','EXECUTE') AS authenticated_helper_grant;
