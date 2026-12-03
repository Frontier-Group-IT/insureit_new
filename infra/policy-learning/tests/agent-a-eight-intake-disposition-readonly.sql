-- READ ONLY: do not write, finalize, assign or retry any policy.
-- Demonstrates correct disposition against live data without exposing PII.
-- The case allowlist is exact; every other intake is out of scope.
WITH target AS (
 SELECT i.id,i.intake_number,i.status,i.processing_lane,
 i.assigned_to_profile_id IS NOT NULL AS human_assigned,
 i.final_policy_id IS NOT NULL AS has_final_policy,i.matched_customer_id,
 (SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g'))
 FROM jsonb_array_elements(coalesce(i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='policy_number' LIMIT 1) AS source_policy_number,
 (SELECT upper(regexp_replace(f->>'value','[^A-Za-z0-9]','','g'))
 FROM jsonb_array_elements(coalesce(i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='vehicle_chassis_number' LIMIT 1) AS source_chassis,
 (SELECT f->>'value' FROM jsonb_array_elements(coalesce(i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='policy_start_date' LIMIT 1) AS source_start,
 (SELECT f->>'value' FROM jsonb_array_elements(coalesce(i.ocr_fields,'[]'::jsonb)) f
 WHERE f->>'key'='policy_end_date' LIMIT 1) AS source_end
 FROM public.policy_intake_requests i
 WHERE i.intake_number IN (
 'PIR-261202-797E39','PIR-261201-8D0360','PIR-261202-083DC5',
 'PIR-261202-8E1C54','PIR-261127-863F68','PIR-261127-7222F7',
 'PIR-261124-90C2DE','PIR-261121-C4AE25')
), evidence AS (
 SELECT t.*,
 q.state queue_state,q.checks_passed,q.parser_id,
 o.state original_state,o.failure_code original_reason,
 bh.state older_tata_bh_state,bh.failure_code older_tata_bh_reason,
 (SELECT count(*) FROM public.policies p
   WHERE p.policy_no_normalized=t.source_policy_number AND p.status='active') active_policy_match,
 (SELECT count(*) FROM public.policies p JOIN public.vehicles v ON v.id=p.vehicle_id
   WHERE p.policy_no_normalized=t.source_policy_number AND p.status='active'
    AND p.start_date::text=t.source_start AND p.end_date::text=t.source_end
    AND upper(regexp_replace(v.chassis_no,'[^A-Za-z0-9]','','g'))=t.source_chassis) exact_duplicate_match,
 (SELECT count(*) FROM public.vehicles v
   WHERE upper(regexp_replace(v.chassis_no,'[^A-Za-z0-9]','','g'))=t.source_chassis) vehicle_master_matches
 FROM target t
 LEFT JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=t.id
 LEFT JOIN public.policy_intake_ai_auto_booking_attempts o ON o.intake_id=t.id
 LEFT JOIN public.policy_intake_ai_tata_bh_repair_attempts bh ON bh.intake_id=t.id
)
SELECT intake_number,status,processing_lane,human_assigned,has_final_policy,
 queue_state,checks_passed,parser_id,original_state,original_reason,
 older_tata_bh_state,older_tata_bh_reason,
 active_policy_match,exact_duplicate_match,vehicle_master_matches,
 CASE
 WHEN has_final_policy THEN 'already_booked_verify_link'
 WHEN intake_number IN ('PIR-261124-90C2DE','PIR-261121-C4AE25')
  AND exact_duplicate_match=1 THEN 'reconcile_existing_policy_only_no_new_booking'
 WHEN intake_number IN ('PIR-261124-90C2DE','PIR-261121-C4AE25')
  THEN 'duplicate_evidence_drift_requires_human'
 WHEN intake_number IN ('PIR-261202-8E1C54','PIR-261127-863F68','PIR-261127-7222F7')
  AND original_reason='vehicle_ownership' AND vehicle_master_matches=1
  THEN 'audited_human_vehicle_ownership_only_no_auto_transfer'
 WHEN intake_number IN ('PIR-261202-8E1C54','PIR-261127-863F68','PIR-261127-7222F7')
  THEN 'ownership_evidence_drift_requires_human'
 WHEN intake_number='PIR-261202-083DC5' THEN 'await_http_response_path_no_retry'
 WHEN intake_number='PIR-261202-797E39' THEN 'nonprod_original_pdf_pipeline_gate'
 WHEN intake_number='PIR-261201-8D0360' AND older_tata_bh_reason='extraction_review'
  THEN 'nonprod_signed_pdf_and_third_stage_gate'
 ELSE 'unclassified_review_hold'
 END AS verified_disposition
FROM evidence ORDER BY intake_number;
