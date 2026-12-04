-- VAPT pre-audit: pin resolution of built-in functions used by the
-- invoker-rights intake search helper. This does not change its SQL
-- body, ownership, API EXECUTE grants, or table RLS.
DO $$
BEGIN
  IF to_regprocedure('public.policy_intake_search_text(public.policy_intake_requests)') IS NULL THEN
    RAISE EXCEPTION 'Expected policy_intake_search_text function is missing';
  END IF;
END
$$;

ALTER FUNCTION public.policy_intake_search_text(public.policy_intake_requests)
  SET search_path TO pg_catalog;
