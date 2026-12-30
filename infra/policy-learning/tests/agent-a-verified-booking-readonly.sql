-- INSUREIT Agent A: read-only canonical booking blocker audit (2026-12-03).
-- No functions, mutations, source URLs, customer names, vehicle identifiers or policy numbers.
-- Run with read-only SELECT privileges against the intended INSUREIT project.
-- Output is a point-in-time diagnostic, never booking authorization.
WITH assigned(intake_number) AS (
  VALUES
    ('PIR-261202-8E1C54'), ('PIR-261202-797E39'),
    ('PIR-261202-083DC5'), ('PIR-261201-8D0360'),
    ('PIR-261127-863F68'), ('PIR-261127-7222F7'),
    ('PIR-261124-90C2DE'), ('PIR-261121-C4AE25')
), snapshot AS (
  SELECT i.id, i.intake_number, i.status, i.processing_lane, i.policy_type,
         i.assigned_to_profile_id, i.final_policy_id, i.lead_source_code,
         i.lead_source_type, i.storage_path, i.storage_bucket,
         q.state AS queue_state, q.parser_id, q.checks_passed,
         q.exception_codes, q.document_id, q.extraction_fingerprint,
         d.draft_payload,
         a.state AS original_state, a.failure_code AS original_failure,
         c.state AS recovery_state, c.failure_code AS recovery_failure,
         s.state AS second_stage_state, s.failure_code AS second_stage_failure
  FROM assigned x
  LEFT JOIN public.policy_intake_requests i ON i.intake_number=x.intake_number
  LEFT JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
  LEFT JOIN public.policy_intake_onboarding_drafts d ON d.intake_id=i.id
  LEFT JOIN public.policy_intake_ai_auto_booking_attempts a ON a.intake_id=i.id
  LEFT JOIN public.policy_intake_ai_canonical_recovery_attempts c ON c.intake_id=i.id
  LEFT JOIN public.policy_intake_ai_icici_od_second_stage_attempts s ON s.intake_id=i.id
)
SELECT s.intake_number, s.status, s.processing_lane, s.policy_type,
       (s.assigned_to_profile_id IS NOT NULL) AS human_assigned,
       (s.final_policy_id IS NOT NULL) AS finalized,
       s.queue_state, s.parser_id, s.checks_passed,
       COALESCE(cardinality(s.exception_codes),-1) AS queue_exception_count,
       EXISTS (
         SELECT 1 FROM public.policy_intake_documents doc
         WHERE doc.id=s.document_id AND doc.intake_id=s.id
           AND doc.is_current AND doc.storage_path=s.storage_path
           AND doc.storage_bucket=s.storage_bucket
       ) AS source_current,
       s.original_state, s.original_failure, s.recovery_state,
       s.recovery_failure, s.second_stage_state, s.second_stage_failure,
       (s.draft_payload IS NOT NULL) AS draft_exists,
       (NULLIF(BTRIM(s.draft_payload->>'issuanceDate'),'') IS NOT NULL)
         AS draft_has_issuance_date,
       (NULLIF(BTRIM(s.draft_payload->>'rmName'),'') IS NOT NULL)
         AS draft_has_rm,
       (SELECT COUNT(*) FROM public.policies p
          WHERE p.policy_no_normalized = UPPER(REGEXP_REPLACE(
            COALESCE(s.draft_payload->>'policyNo',''),'[^A-Za-z0-9]','','g'))
          AND NULLIF(s.draft_payload->>'policyNo','') IS NOT NULL
       ) AS registered_policy_matches,
       (SELECT COUNT(*) FROM public.policy_intake_requests peer
          JOIN public.policy_intake_onboarding_drafts pd ON pd.intake_id=peer.id
          WHERE peer.id<>s.id AND peer.status NOT IN ('completed','rejected')
            AND peer.final_policy_id IS NULL
            AND NULLIF(s.draft_payload->>'policyNo','') IS NOT NULL
            AND UPPER(REGEXP_REPLACE(pd.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))
              = UPPER(REGEXP_REPLACE(s.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))
       ) AS other_open_same_policy_number,
       (SELECT COUNT(*) FROM public.vehicles v
          WHERE NULLIF(s.draft_payload->>'chassisNo','') IS NOT NULL
            AND UPPER(REGEXP_REPLACE(COALESCE(v.chassis_no,''),'[^A-Za-z0-9]','','g'))
              = UPPER(REGEXP_REPLACE(s.draft_payload->>'chassisNo','[^A-Za-z0-9]','','g'))
       ) AS existing_chassis_matches,
       (SELECT COUNT(*) FROM public.intermediaries im
          WHERE im.intermediary_code=s.lead_source_code
            AND im.intermediary_type=s.lead_source_type
            AND im.account_status='active'
       ) AS active_source_matches
FROM snapshot s
ORDER BY s.intake_number;
