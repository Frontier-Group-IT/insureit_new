-- Read-only provenance search for customer Firebase SELECT and IT Super User DELETE policy names.
-- Returns migration IDs and names only. Does not emit statements, policy expressions,
-- JWTs, user data, Storage objects, or credentials.
WITH target AS (
  SELECT DISTINCT policyname
  FROM pg_policies
  WHERE schemaname='public'
    AND (policyname='staff_delete_reserved_for_it_super_user'
      OR policyname LIKE 'firebase_customer_%')
)
SELECT t.policyname, m.version, m.name AS migration_name
FROM target t
LEFT JOIN supabase_migrations.schema_migrations m
  ON position(t.policyname IN array_to_string(m.statements,E'\n'))>0
ORDER BY t.policyname,m.version;
