-- READ-ONLY comparison of four sensitive claim-document Storage SELECT policies.
-- Check in disposable replay before any test-only overlay or synthetic records.
-- Hashes generated from production pg_policies catalog metadata on 2026-12-05.
-- No Storage paths, object rows, policies' predicate text, tokens or secrets.
WITH expected(policyname,metadata_md5) AS (
 VALUES
 ('Portal claim users can read claim document files','98517a7d78dacf8cd3e4021672734a34'),
 ('claim document objects hierarchy read','68d989c7689cc6a9bbdd062a4b2516f7'),
 ('claim_document_objects_read_accessible_customer','5d542b73f0a74539aab4f3582dcaece7'),
 ('partner scoped claim document preview','4869258876d55e2b3fe436e705477cca')
)
SELECT e.policyname,CASE
 WHEN p.policyname IS NULL THEN 'MISSING'
 WHEN md5(concat_ws('|',p.permissive,p.cmd,p.roles::text,coalesce(p.qual,''),coalesce(p.with_check,'')))=e.metadata_md5 THEN 'MATCH'
 ELSE 'DIFFERENT' END status
FROM expected e LEFT JOIN pg_policies p ON
 p.schemaname='storage' AND p.tablename='objects' AND p.policyname=e.policyname
ORDER BY e.policyname;
