-- Read-only metadata fingerprint for production-vs-staging VAPT parity.
-- Returns ONLY category counts and MD5 fingerprints, not policy/function bodies,
-- user data, Auth users, claim documents, Storage objects, keys or secrets.
-- MD5 here is a deterministic drift checksum, not a security authenticator.
-- Compare in a protected environment; this does not validate authorization
-- behavior or replace synthetic-user access tests.
WITH required_categories(component) AS (
  VALUES
    ('public_tables'),
    ('public_columns'),
    ('public_table_effective_grants'),
    ('public_views'),
    ('public_functions'),
    ('public_function_effective_grants'),
    ('public_indexes'),
    ('public_constraints'),
    ('public_triggers'),
    ('public_enum_values'),
    ('public_policies'),
    ('public_default_acl'),
    ('storage_object_policies'),
    ('storage_object_permissions'),
    ('storage_buckets')
),
items AS (
  SELECT 'public_tables' AS component,
    concat_ws('|',n.nspname,c.relname,c.relkind::text,c.relrowsecurity::text,
      c.relforcerowsecurity::text,coalesce(c.relacl::text,''),coalesce(c.reloptions::text,'')) AS item
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind IN ('r','p')

  UNION ALL
  SELECT 'public_columns',
    concat_ws('|',c.relname,a.attnum::text,a.attname,
      format_type(a.atttypid,a.atttypmod),a.attnotnull::text,
      a.attidentity::text,a.attgenerated::text,
      coalesce(pg_get_expr(d.adbin,d.adrelid),''))
  FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
  WHERE n.nspname='public' AND c.relkind IN ('r','p')
    AND a.attnum>0 AND NOT a.attisdropped

  UNION ALL
  SELECT 'public_table_effective_grants',
    concat_ws('|',c.relname,
      has_table_privilege('anon',c.oid,'SELECT')::text,
      has_table_privilege('anon',c.oid,'INSERT')::text,
      has_table_privilege('anon',c.oid,'UPDATE')::text,
      has_table_privilege('anon',c.oid,'DELETE')::text,
      has_table_privilege('authenticated',c.oid,'SELECT')::text,
      has_table_privilege('authenticated',c.oid,'INSERT')::text,
      has_table_privilege('authenticated',c.oid,'UPDATE')::text,
      has_table_privilege('authenticated',c.oid,'DELETE')::text)
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind IN ('r','p')

  UNION ALL
  SELECT 'public_views',
    concat_ws('|',c.relname,c.relkind::text,coalesce(c.reloptions::text,''),
      coalesce(c.relacl::text,''),md5(pg_get_viewdef(c.oid,true)))
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind IN ('v','m')

  UNION ALL
  SELECT 'public_functions',
    concat_ws('|',p.oid::regprocedure::text,p.prosecdef::text,
      p.provolatile::text,coalesce(p.proacl::text,''),
      coalesce(p.proconfig::text,''),md5(pg_get_functiondef(p.oid)))
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public'

  UNION ALL
  SELECT 'public_function_effective_grants',
    concat_ws('|',p.oid::regprocedure::text,
      has_function_privilege('anon',p.oid,'EXECUTE')::text,
      has_function_privilege('authenticated',p.oid,'EXECUTE')::text)
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public'

  UNION ALL
  SELECT 'public_indexes',
    concat_ws('|',i.indexrelid::regclass::text,md5(pg_get_indexdef(i.indexrelid)))
  FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'

  UNION ALL
  SELECT 'public_constraints',
    concat_ws('|',con.conname,con.conrelid::regclass::text,
      md5(pg_get_constraintdef(con.oid,true)))
  FROM pg_constraint con JOIN pg_namespace n ON n.oid=con.connamespace
  WHERE n.nspname='public'

  UNION ALL
  SELECT 'public_triggers',
    concat_ws('|',tg.tgname,tg.tgrelid::regclass::text,
      md5(pg_get_triggerdef(tg.oid,true)))
  FROM pg_trigger tg JOIN pg_class c ON c.oid=tg.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND NOT tg.tgisinternal

  UNION ALL
  SELECT 'public_enum_values',
    concat_ws('|',t.typname,e.enumsortorder::text,e.enumlabel)
  FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
  JOIN pg_enum e ON e.enumtypid=t.oid WHERE n.nspname='public'

  UNION ALL
  SELECT 'public_policies',
    concat_ws('|',schemaname,tablename,policyname,permissive,
      cmd,roles::text,coalesce(qual,''),coalesce(with_check,''))
  FROM pg_policies WHERE schemaname='public'

  UNION ALL
  SELECT 'public_default_acl',
    concat_ws('|',coalesce(n.nspname,''),pg_get_userbyid(a.defaclrole),
      a.defaclobjtype::text,coalesce(a.defaclacl::text,''))
  FROM pg_default_acl a
  LEFT JOIN pg_namespace n ON n.oid=a.defaclnamespace
  WHERE n.nspname='public'

  UNION ALL
  SELECT 'storage_object_policies',
    concat_ws('|',schemaname,tablename,policyname,permissive,
      cmd,roles::text,coalesce(qual,''),coalesce(with_check,''))
  FROM pg_policies WHERE schemaname='storage' AND tablename='objects'

  UNION ALL
  SELECT 'storage_object_permissions',
    concat_ws('|',c.relname,c.relrowsecurity::text,
      c.relforcerowsecurity::text,coalesce(c.relacl::text,''),
      has_table_privilege('anon',c.oid,'SELECT')::text,
      has_table_privilege('anon',c.oid,'INSERT')::text,
      has_table_privilege('anon',c.oid,'UPDATE')::text,
      has_table_privilege('anon',c.oid,'DELETE')::text,
      has_table_privilege('authenticated',c.oid,'SELECT')::text,
      has_table_privilege('authenticated',c.oid,'INSERT')::text,
      has_table_privilege('authenticated',c.oid,'UPDATE')::text,
      has_table_privilege('authenticated',c.oid,'DELETE')::text)
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='storage' AND c.relname='objects'

  UNION ALL
  SELECT 'storage_buckets',
    concat_ws('|',b.id,b.name,b.public::text,
      coalesce(b.file_size_limit::text,''),
      coalesce(b.allowed_mime_types::text,''))
  FROM storage.buckets b
)
SELECT required.component,
  COUNT(items.item)::integer AS object_count,
  md5(coalesce(string_agg(items.item,E'\n' ORDER BY items.item),'')) AS fingerprint
FROM required_categories required
LEFT JOIN items ON items.component=required.component
GROUP BY required.component
ORDER BY required.component;
