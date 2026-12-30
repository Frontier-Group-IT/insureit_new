-- Read-only VAPT object identity inventory. Emits hashes, NOT definitions, policy predicates or data.
-- Use on production AND isolated replay. Hashes are comparison identifiers, not cryptographic authenticators.
WITH objects AS (
  SELECT 'policy'::text component,
     md5('public.' || tablename || '|' || policyname) identity_hash,
     md5(concat_ws('|',permissive,cmd,roles::text,coalesce(qual,''),coalesce(with_check,''))) metadata_hash
  FROM pg_policies WHERE schemaname='public'
  UNION ALL
  SELECT 'function',
     md5('public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'),
     md5(concat_ws('|',p.prosecdef::text,p.provolatile::text,coalesce(p.proacl::text,''),coalesce(p.proconfig::text,''),pg_get_functiondef(p.oid)))
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
  UNION ALL
  SELECT 'bucket',md5(b.id::text),md5(concat_ws('|',b.name,b.public::text,coalesce(b.file_size_limit::text,''),coalesce(b.allowed_mime_types::text,'')))
  FROM storage.buckets b
  UNION ALL
  SELECT 'trigger',md5('public.'||c.relname||'|'||t.tgname),md5(pg_get_triggerdef(t.oid,true))
  FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND NOT t.tgisinternal
)
SELECT component,identity_hash,metadata_hash FROM objects ORDER BY component,identity_hash;
