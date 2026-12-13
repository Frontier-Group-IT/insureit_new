-- SYNTHETIC ONLY. Isolated PostgreSQL policy-semantics regression.
-- This is NOT a copy of INSUREIT production RLS policies or an authorization certification.
-- Tests ownership, mismatched claim/document links and PERMISSIVE/RESTRICTIVE
-- composition observed in production metadata using disposable synthetic UUIDs.
\set ON_ERROR_STOP on
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='vapt_synthetic_authenticated') THEN
    CREATE ROLE vapt_synthetic_authenticated NOLOGIN;
  END IF;
END;
$$;
CREATE SCHEMA vapt_synthetic;
CREATE TABLE vapt_synthetic.claims (id uuid PRIMARY KEY, customer_id uuid NOT NULL);
CREATE TABLE vapt_synthetic.claim_documents (
  id uuid PRIMARY KEY, claim_id uuid NOT NULL REFERENCES vapt_synthetic.claims(id),
  customer_id uuid NOT NULL
);
CREATE FUNCTION vapt_synthetic.customer_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('vapt.synthetic.customer_id',true),'')::uuid;
$$;
CREATE FUNCTION vapt_synthetic.is_it_super_user() RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT current_setting('vapt.synthetic.role',true)='it_super_user';
$$;
GRANT USAGE ON SCHEMA vapt_synthetic TO vapt_synthetic_authenticated;
GRANT SELECT ON vapt_synthetic.claims TO vapt_synthetic_authenticated;
GRANT SELECT, DELETE ON vapt_synthetic.claim_documents TO vapt_synthetic_authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA vapt_synthetic TO vapt_synthetic_authenticated;
ALTER TABLE vapt_synthetic.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE vapt_synthetic.claim_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY synthetic_claim_owner_select ON vapt_synthetic.claims
  FOR SELECT TO vapt_synthetic_authenticated
  USING (customer_id=vapt_synthetic.customer_id());
CREATE POLICY synthetic_document_owner_select ON vapt_synthetic.claim_documents
  FOR SELECT TO vapt_synthetic_authenticated
  USING (
    customer_id=vapt_synthetic.customer_id()
    AND EXISTS(
      SELECT 1 FROM vapt_synthetic.claims c
      WHERE c.id=claim_id AND c.customer_id=claim_documents.customer_id
    )
  );
CREATE POLICY synthetic_document_owner_delete ON vapt_synthetic.claim_documents
  FOR DELETE TO vapt_synthetic_authenticated
  USING (customer_id=vapt_synthetic.customer_id());
CREATE POLICY synthetic_staff_delete_restriction ON vapt_synthetic.claim_documents
  AS RESTRICTIVE FOR DELETE TO vapt_synthetic_authenticated
  USING (vapt_synthetic.is_it_super_user());

INSERT INTO vapt_synthetic.claims VALUES
  ('10000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000002');
INSERT INTO vapt_synthetic.claim_documents VALUES
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000002'),
  -- Deliberately mismatched customer and claim identity: must be invisible to either tenant.
  ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000002');
COMMIT;

SET ROLE vapt_synthetic_authenticated;
SELECT set_config('vapt.synthetic.customer_id','a0000000-0000-4000-8000-000000000001',false);
SELECT set_config('vapt.synthetic.role','customer',false);
DO $$
DECLARE visible_ids uuid[]; removed int;
BEGIN
  SELECT array_agg(id ORDER BY id) INTO visible_ids FROM vapt_synthetic.claim_documents;
  IF visible_ids IS DISTINCT FROM ARRAY['20000000-0000-4000-8000-000000000001'::uuid] THEN
    RAISE EXCEPTION 'Synthetic customer A cross-tenant SELECT isolation FAILED: %',visible_ids;
  END IF;
  DELETE FROM vapt_synthetic.claim_documents WHERE id='20000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS removed=ROW_COUNT;
  IF removed<>0 THEN RAISE EXCEPTION 'Synthetic customer direct DELETE bypassed restrictive guard'; END IF;
END;
$$;

SELECT set_config('vapt.synthetic.customer_id','b0000000-0000-4000-8000-000000000002',false);
DO $$
DECLARE visible_ids uuid[]; removed int;
BEGIN
  SELECT array_agg(id ORDER BY id) INTO visible_ids FROM vapt_synthetic.claim_documents;
  IF visible_ids IS DISTINCT FROM ARRAY['20000000-0000-4000-8000-000000000002'::uuid] THEN
    RAISE EXCEPTION 'Synthetic customer B cross-tenant SELECT isolation FAILED: %',visible_ids;
  END IF;
  DELETE FROM vapt_synthetic.claim_documents WHERE id='20000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS removed=ROW_COUNT;
  IF removed<>0 THEN RAISE EXCEPTION 'Synthetic tenant B deleted customer A document'; END IF;
END;
$$;

SELECT set_config('vapt.synthetic.customer_id','a0000000-0000-4000-8000-000000000001',false);
SELECT set_config('vapt.synthetic.role','it_super_user',false);
DO $$
DECLARE removed int;
BEGIN
  DELETE FROM vapt_synthetic.claim_documents WHERE id='20000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS removed=ROW_COUNT;
  IF removed<>1 THEN RAISE EXCEPTION 'Synthetic IT role delete expected one row, got %',removed; END IF;
END;
$$;
RESET ROLE;
SELECT 'PASS: synthetic two-customer SELECT isolation, mismatched link denial, restrictive DELETE and IT-role handling' AS result;
