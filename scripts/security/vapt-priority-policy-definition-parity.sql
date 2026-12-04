-- READ-ONLY metadata parity after disposable-only RLS reconstruction.
-- Expected MD5 values were collected from production pg_policies via read-only query.
-- No policy expression is printed. Exact metadata match is a stricter requirement
-- than identity/mode checks, but still not a full security authorization proof.
WITH expected(tablename,policyname,metadata_md5) AS (
 VALUES
 ('claim_document_verifications','staff_delete_reserved_for_it_super_user','fa3b4da2e0233f45906fa891548a0bc2'),
 ('claim_documents','firebase_customer_claim_documents_select','ea5a9d2226466bbba3637151e42b07ee'),
 ('claim_documents','staff_delete_reserved_for_it_super_user','fa3b4da2e0233f45906fa891548a0bc2'),
 ('claims','firebase_customer_claims_select','66be19c9589de97b7039c8124fd84d29'),
 ('policy_documents','firebase_customer_policy_documents_select','542f15f6757f37c02560d1a9edb3e8b9'),
 ('policy_documents','staff_delete_reserved_for_it_super_user','fa3b4da2e0233f45906fa891548a0bc2'),
 ('policies','firebase_customer_policies_select','66be19c9589de97b7039c8124fd84d29')
)
SELECT e.tablename,e.policyname,
 CASE WHEN p.policyname IS NULL THEN 'MISSING'
 WHEN md5(concat_ws('|',p.permissive,p.cmd,p.roles::text,coalesce(p.qual,''),coalesce(p.with_check,'')))=e.metadata_md5 THEN 'MATCH'
 ELSE 'DIFFERENT' END AS status
FROM expected e LEFT JOIN pg_policies p
  ON p.schemaname='public' AND p.tablename=e.tablename AND p.policyname=e.policyname
ORDER BY e.tablename,e.policyname;
