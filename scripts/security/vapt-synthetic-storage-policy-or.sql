-- SYNTHETIC MODEL ONLY: demonstrate PostgreSQL PERMISSIVE SELECT policy OR semantics.
-- Based on a READ-ONLY observation of a production storage.objects policy family.
-- No production SQL, user data, Auth accounts, file paths, or Storage access.
\set ON_ERROR_STOP on
CREATE TABLE vapt_synthetic.storage_objects (
 id uuid PRIMARY KEY, bucket_id text NOT NULL, name text NOT NULL, customer_id uuid NOT NULL
);
CREATE FUNCTION vapt_synthetic.is_portal_claim_user() RETURNS boolean
LANGUAGE sql STABLE AS $$
 SELECT current_setting('vapt.synthetic.role',true) IN ('manager','claim_processor','admin','super_admin','it_super_user','it_user');
$$;
GRANT SELECT ON vapt_synthetic.storage_objects TO vapt_synthetic_authenticated;
GRANT EXECUTE ON FUNCTION vapt_synthetic.is_portal_claim_user() TO vapt_synthetic_authenticated;
ALTER TABLE vapt_synthetic.storage_objects ENABLE ROW LEVEL SECURITY;
CREATE POLICY synthetic_portal_claim_bucket_read ON vapt_synthetic.storage_objects
 FOR SELECT TO vapt_synthetic_authenticated
 USING(bucket_id='claim-documents' AND vapt_synthetic.is_portal_claim_user());
CREATE POLICY synthetic_customer_scoped_bucket_read ON vapt_synthetic.storage_objects
 FOR SELECT TO vapt_synthetic_authenticated
 USING(bucket_id='claim-documents' AND customer_id=vapt_synthetic.customer_id());
INSERT INTO vapt_synthetic.storage_objects VALUES
 ('30000000-0000-4000-8000-000000000001','claim-documents','synthetic/a.pdf','a0000000-0000-4000-8000-000000000001'),
 ('30000000-0000-4000-8000-000000000002','claim-documents','synthetic/b.pdf','b0000000-0000-4000-8000-000000000002');

SET ROLE vapt_synthetic_authenticated;
SELECT set_config('vapt.synthetic.customer_id','a0000000-0000-4000-8000-000000000001',false);
SELECT set_config('vapt.synthetic.role','customer',false);
DO $$
DECLARE result_count int;
BEGIN
 SELECT count(*) INTO result_count FROM vapt_synthetic.storage_objects;
 IF result_count<>1 THEN RAISE EXCEPTION 'Synthetic customer A should see one object, got %',result_count; END IF;
END;
$$;
SELECT set_config('vapt.synthetic.role','manager',false);
DO $$
DECLARE result_count int;
BEGIN
 SELECT count(*) INTO result_count FROM vapt_synthetic.storage_objects;
 IF result_count<>2 THEN RAISE EXCEPTION 'Expected synthetic broad OR policy effect, got %',result_count; END IF;
END;
$$;
RESET ROLE;
SELECT 'PASS: synthetic permissive portal-role SELECT overrides a separate ownership-scoped permissive SELECT; scope review required' AS model_result;
