-- Extend existing service-only report predicates to a validated comma-separated union.
-- Scalar callers retain signatures, aggregation and ACLs. Null is unrestricted.
-- Abort atomically if the installed function bodies differ from the expected predicates.
DO $migration$
DECLARE
  item record;
  definition text;
  patched text;
BEGIN
  FOR item IN SELECT * FROM (VALUES
    ('public.get_policy_business_report_v5(uuid[],date,date,uuid,uuid,text,text,text,integer,integer)', 1),
    ('public.get_policy_business_report_v4(uuid[],date,date,uuid,uuid,text,text,text,integer,integer)', 1),
    ('public.get_renewal_report_v4(uuid[],integer,uuid,uuid,text,text,text,text,integer,integer)', 1),
    ('public.get_finance_report_v3(uuid[],date,date,uuid,uuid,text,text,text,text,integer,integer)', 1),
    ('public.get_claims_report_v2(uuid[],date,date,uuid,text,text,text,text,integer,integer)', 1),
    ('public.get_operations_compliance_report_v2(uuid[],integer,text,text,text,integer,integer)', 2)
  ) AS targets(signature, expected_count)
  LOOP
    definition := pg_get_functiondef(to_regprocedure(item.signature));
    IF definition IS NULL THEN RAISE EXCEPTION 'Missing report function: %', item.signature; END IF;
    IF (length(definition)-length(replace(definition,'=lower(p_business_line)','')))/length('=lower(p_business_line)') <> item.expected_count THEN
      RAISE EXCEPTION 'Unexpected report business predicate: %', item.signature;
    END IF;
    patched := replace(definition, '=lower(p_business_line)', '=ANY(string_to_array(lower(p_business_line), '',''))');
    EXECUTE patched;
  END LOOP;
END;
$migration$;
