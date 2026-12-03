-- Agent A isolated recovery READ-ONLY preflight, 3 Dec 2026.
-- No PII, source file bytes, document URLs, customer names or policy numbers.
-- Does not claim/retry/repair/modify any intake or policy.
WITH scope(intake_number) AS (
  VALUES
  ('PIR-261202-8E1C54'),('PIR-261202-797E39'),
  ('PIR-261202-083DC5'),('PIR-261201-8D0360'),
  ('PIR-261127-863F68'),('PIR-261127-7222F7'),
  ('PIR-261124-90C2DE'),('PIR-261121-C4AE25'),
  ('PIR-261202-41FF80'),('PIR-261202-9A7F7D'),
  ('PIR-261202-26A988'),('PIR-261202-D95E82'),
  ('PIR-261202-C18AE5')
), snapshot AS (
 SELECT s.intake_number,i.id,i.status,i.policy_type,i.processing_lane,
        i.final_policy_id,i.assigned_to_profile_id,
        i.storage_bucket,i.storage_path,i.ocr_fields,
        q.document_id,q.extraction_fingerprint,q.state queue_state,
        q.parser_id,q.checks_passed,q.exception_codes,
        d.draft_payload draft,d.revision,
        a.state original_state,a.failure_code original_failure,
        h.state http502_retry_state,
        c.state canonical_recovery_state,
        st.state second_stage_state
 FROM scope s
 LEFT JOIN policy_intake_requests i ON i.intake_number=s.intake_number
 LEFT JOIN policy_intake_ai_processing_queue q ON q.intake_id=i.id
 LEFT JOIN policy_intake_onboarding_drafts d ON d.intake_id=i.id
 LEFT JOIN policy_intake_ai_auto_booking_attempts a ON a.intake_id=i.id
 LEFT JOIN policy_intake_ai_icici_od_http502_recovery h ON h.intake_id=i.id
 LEFT JOIN policy_intake_ai_canonical_recovery_attempts c ON c.intake_id=i.id
 LEFT JOIN policy_intake_ai_icici_od_second_stage_attempts st ON st.intake_id=i.id
), extracted AS (
 SELECT x.*,
   (SELECT f->>'value' FROM jsonb_array_elements(COALESCE(x.ocr_fields,'[]'::jsonb)) f
     WHERE f->>'key'='vehicle_registration_number' LIMIT 1) AS source_plate,
   (SELECT f->>'value' FROM jsonb_array_elements(COALESCE(x.ocr_fields,'[]'::jsonb)) f
     WHERE f->>'key'='vehicle_registration_status' LIMIT 1) AS source_registration_status,
   (SELECT count(*) FROM jsonb_array_elements(COALESCE(x.ocr_fields,'[]'::jsonb)) f
     WHERE f->>'key'='vehicle_rto_name') AS source_rto_city_fields
 FROM snapshot x
)
SELECT e.intake_number,e.policy_type,e.processing_lane,e.status,
 (e.assigned_to_profile_id IS NOT NULL) AS human_assigned,
 (e.final_policy_id IS NOT NULL) AS linked_final_policy,
 e.queue_state,e.parser_id,e.checks_passed,
 (e.extraction_fingerprint IS NOT NULL) AS has_verified_fingerprint,
 EXISTS(SELECT 1 FROM policy_intake_documents doc
   WHERE doc.intake_id=e.id AND doc.id=e.document_id AND doc.is_current
   AND doc.storage_bucket=e.storage_bucket AND doc.storage_path=e.storage_path)
   AS queue_current_pdf_matches,
 COALESCE(cardinality(e.exception_codes),0) AS queue_exception_count,
 e.original_state,e.original_failure,e.second_stage_state,
 e.canonical_recovery_state,e.http502_retry_state,
 (e.draft IS NOT NULL) AS saved_draft,
 (e.draft->>'registrationMode') AS saved_registration_mode,
 (NULLIF(e.draft->>'registrationNo','') IS NOT NULL) AS saved_registration_number,
 -- Source-only boolean: never output registration characters.
 (length(UPPER(REGEXP_REPLACE(COALESCE(e.source_plate,''),'[^A-Za-z0-9]','','g')))=9
  AND substring(UPPER(REGEXP_REPLACE(COALESCE(e.source_plate,''),'[^A-Za-z0-9]','','g')) from 3 for 2)='BH') AS source_is_bharat_registration,
 (e.source_registration_status='registered') AS source_says_registered,
 (e.source_rto_city_fields=0) AS source_rto_city_absent,
 (NULLIF(e.draft->>'rtoName','') IS NULL) AS draft_rto_city_absent,
 (e.draft->>'remarks' LIKE '%IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS:%') AS draft_provisional_rto_marker,
 (e.draft->>'remarks' LIKE '%IFFCO_FUEL_FROM_JCB_MODEL:%') AS draft_fuel_provenance,
 (SELECT count(*) FROM policies p WHERE p.policy_no_normalized =
     UPPER(REGEXP_REPLACE(COALESCE(e.draft->>'policyNo',''),'[^A-Za-z0-9]','','g'))
     AND NULLIF(e.draft->>'policyNo','') IS NOT NULL) AS existing_policy_number_count,
 (SELECT count(*) FROM vehicles v WHERE NULLIF(e.draft->>'chassisNo','') IS NOT NULL
   AND UPPER(REGEXP_REPLACE(COALESCE(v.chassis_no,''),'[^A-Za-z0-9]','','g'))=
       UPPER(REGEXP_REPLACE(e.draft->>'chassisNo','[^A-Za-z0-9]','','g')))
   AS matched_chassis_count
FROM extracted e
ORDER BY e.intake_number;
) AS source_is_bharat_registration,
 (e.source_registration_status='registered') AS source_says_registered,
 (e.source_rto_city_fields=0) AS source_rto_city_absent,
 (NULLIF(e.draft->>'rtoName','') IS NULL) AS draft_rto_city_absent,
 (e.draft->>'remarks' LIKE '%IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS:%') AS draft_provisional_rto_marker,
 (e.draft->>'remarks' LIKE '%IFFCO_FUEL_FROM_JCB_MODEL:%') AS draft_fuel_provenance,
 (SELECT count(*) FROM policies p WHERE p.policy_no_normalized =
     UPPER(REGEXP_REPLACE(COALESCE(e.draft->>'policyNo',''),'[^A-Za-z0-9]','','g'))
     AND NULLIF(e.draft->>'policyNo','') IS NOT NULL) AS existing_policy_number_count,
 (SELECT count(*) FROM vehicles v WHERE NULLIF(e.draft->>'chassisNo','') IS NOT NULL
   AND UPPER(REGEXP_REPLACE(COALESCE(v.chassis_no,''),'[^A-Za-z0-9]','','g'))=
       UPPER(REGEXP_REPLACE(e.draft->>'chassisNo','[^A-Za-z0-9]','','g')))
   AS matched_chassis_count
FROM extracted e
ORDER BY e.intake_number;
) AS source_is_bharat_registration,
 (e.source_registration_status='registered') AS source_says_registered,
 (e.source_rto_city_fields=0) AS source_rto_city_absent,
 (NULLIF(e.draft->>'rtoName','') IS NULL) AS draft_rto_city_absent,
 (e.draft->>'remarks' LIKE '%IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS:%') AS draft_provisional_rto_marker,
 (e.draft->>'remarks' LIKE '%IFFCO_FUEL_FROM_JCB_MODEL:%') AS draft_fuel_provenance,
 (SELECT count(*) FROM policies p WHERE p.policy_no_normalized =
     UPPER(REGEXP_REPLACE(COALESCE(e.draft->>'policyNo',''),'[^A-Za-z0-9]','','g'))
     AND NULLIF(e.draft->>'policyNo','') IS NOT NULL) AS existing_policy_number_count,
 (SELECT count(*) FROM vehicles v WHERE NULLIF(e.draft->>'chassisNo','') IS NOT NULL
   AND UPPER(REGEXP_REPLACE(COALESCE(v.chassis_no,''),'[^A-Za-z0-9]','','g'))=
       UPPER(REGEXP_REPLACE(e.draft->>'chassisNo','[^A-Za-z0-9]','','g')))
   AS matched_chassis_count
FROM extracted e
ORDER BY e.intake_number;
) AS source_is_bharat_registration,
 (e.source_registration_status='registered') AS source_says_registered,
 (e.source_rto_city_fields=0) AS source_rto_city_absent,
 (NULLIF(e.draft->>'rtoName','') IS NULL) AS draft_rto_city_absent,
 (e.draft->>'remarks' LIKE '%IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS:%') AS draft_provisional_rto_marker,
 (e.draft->>'remarks' LIKE '%IFFCO_FUEL_FROM_JCB_MODEL:%') AS draft_fuel_provenance,
 (SELECT count(*) FROM policies p WHERE p.policy_no_normalized =
     UPPER(REGEXP_REPLACE(COALESCE(e.draft->>'policyNo',''),'[^A-Za-z0-9]','','g'))
     AND NULLIF(e.draft->>'policyNo','') IS NOT NULL) AS existing_policy_number_count,
 (SELECT count(*) FROM vehicles v WHERE NULLIF(e.draft->>'chassisNo','') IS NOT NULL
   AND UPPER(REGEXP_REPLACE(COALESCE(v.chassis_no,''),'[^A-Za-z0-9]','','g'))=
       UPPER(REGEXP_REPLACE(e.draft->>'chassisNo','[^A-Za-z0-9]','','g')))
   AS matched_chassis_count
FROM extracted e
ORDER BY e.intake_number;
