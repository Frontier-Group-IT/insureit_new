-- INSUREIT Go Digit B50EE3 historical auto-booking hold: read-only, one-intake preflight.
-- Evaluates CURRENT database state, not a substitute for signed-current-PDF proof.
-- NEVER creates a booking claim, changes a draft, retries n8n or books a policy.
WITH target AS (
 SELECT r.id,r.intake_number,r.status,r.policy_type,r.processing_lane,r.final_policy_id,
 r.assigned_to_profile_id,r.lead_source_code,r.lead_source_type,r.storage_bucket,r.storage_path,
 q.document_id,q.state queue_state,q.parser_id,q.checks_passed,q.exception_codes,q.extraction_fingerprint,
 d.draft_payload,d.revision,d.created_at draft_created,
 a.state booking_state,a.failure_code booking_failure,a.claimed_at booking_claimed,a.finished_at booking_finished,
 a.document_id booking_document,a.extraction_fingerprint booking_fingerprint
 FROM public.policy_intake_requests r
 LEFT JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=r.id
 LEFT JOIN public.policy_intake_onboarding_drafts d ON d.intake_id=r.id
 LEFT JOIN public.policy_intake_ai_auto_booking_attempts a ON a.intake_id=r.id
 WHERE r.intake_number='PIR-261210-B50EE3'
), source AS (
 SELECT t.*,
 regexp_replace(upper(coalesce(draft_payload->>'policyNo','')),'[^A-Z0-9]','','g') normalized_number,
 regexp_replace(upper(coalesce(draft_payload->>'chassisNo','')),'[^A-Z0-9]','','g') normalized_chassis
 FROM target t
), checks AS (
 SELECT s.intake_number,
 (s.final_policy_id IS NULL AND s.status='in_review' AND s.processing_lane='automation' AND s.policy_type='motor'
   AND s.assigned_to_profile_id IS NULL) AS intake_unbooked_unassigned,
 (s.queue_state='verified' AND s.parser_id='go_digit_jcb_new_unregistered_native_pdf' AND s.checks_passed=18
   AND cardinality(s.exception_codes)=0 AND s.extraction_fingerprint ~ '^[A-Fa-f0-9]{64}$') AS parser_queue_fully_verified,
 (SELECT count(*)=1 FROM public.policy_intake_documents pd WHERE pd.intake_id=s.id AND pd.is_current=true
   AND pd.id=s.document_id AND pd.storage_bucket=s.storage_bucket AND pd.storage_path=s.storage_path) AS same_current_document,
 (s.booking_state='review_required' AND s.booking_failure='extraction_review' AND s.booking_finished IS NOT NULL
   AND s.booking_document=s.document_id AND s.booking_fingerprint=s.extraction_fingerprint) AS historical_terminal_precommit_review,
 (s.revision=1 AND s.draft_payload->>'registrationMode'='unregistered'
   AND s.draft_payload->>'vehicleClass'='MISD' AND s.draft_payload->>'policyProduct'='Package'
   AND s.draft_payload->>'cpaOpted'='Yes' AND s.draft_payload->>'make'='JCB'
   AND s.draft_payload->>'fuelType'='Diesel' AND s.normalized_chassis<>'' AND s.normalized_number<>'') AS saved_draft_source_shape,
 (round(coalesce((s.draft_payload->>'od')::numeric,0)+coalesce((s.draft_payload->>'tp')::numeric,0)
   +coalesce((s.draft_payload->>'cpa')::numeric,0)+coalesce((s.draft_payload->>'addOnPremium')::numeric,0),2)=12453.02
   AND (s.draft_payload->>'cpa')::numeric=330 AND (s.draft_payload->>'tp')::numeric=7317) AS source_premium_split_reconciles,
 (SELECT count(*)=0 FROM public.policies p WHERE regexp_replace(upper(coalesce(p.policy_no_normalized,p.policy_no,'')),'[^A-Z0-9]','','g')=s.normalized_number) AS no_policy_number_match,
 (SELECT count(*)=0 FROM public.policy_endorsement_numbers en WHERE en.normalized_number=s.normalized_number) AS no_endorsement_alias,
 (SELECT count(*)=0 FROM public.policies p JOIN public.vehicles v ON v.id=p.vehicle_id
   WHERE regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')=s.normalized_chassis) AS no_registered_policy_on_chassis,
 (SELECT count(*)=0 FROM public.policy_documents pd WHERE pd.source_intake_id=s.id OR pd.source_intake_document_id=s.document_id) AS no_existing_registered_document_link,
 (SELECT count(*)=0 FROM public.policy_intake_ai_reconciled_recovery_attempts x WHERE x.intake_id=s.id)
   AND (SELECT count(*)=0 FROM public.policy_intake_ai_auto_booking_recovery_attempts x WHERE x.intake_id=s.id)
   AND (SELECT count(*)=0 FROM public.policy_intake_ai_canonical_recovery_attempts x WHERE x.intake_id=s.id)
   AND (SELECT count(*)=0 FROM public.policy_intake_ai_stranded_claim_recovery x WHERE x.intake_id=s.id) AS no_prior_recovery_claims,
 (SELECT count(*)=1 FROM public.intermediaries i
    LEFT JOIN public.intermediary_onboarding_applications app ON app.id=i.application_id
    LEFT JOIN LATERAL (SELECT p.associate_employee_id FROM public.posp_misp_onboarding_profiles p
      WHERE p.partner_record_id=app.partner_record_id AND p.associate_employee_id IS NOT NULL
      ORDER BY p.created_at DESC LIMIT 1) pf ON true
    JOIN public.employees emp ON emp.id=coalesce(i.associate_employee_id,pf.associate_employee_id)
    WHERE i.intermediary_code=s.lead_source_code AND i.intermediary_type=s.lead_source_type
      AND i.account_status='active' AND lower(emp.department)='sales'
      AND emp.employment_status='active' AND nullif(btrim(emp.full_name),'') IS NOT NULL) AS active_single_rm_source,
 (s.booking_finished<s.draft_created) AS failed_attempt_predates_draft,
 (coalesce(s.draft_payload->>'rmName','')='') AS saved_rm_needs_reconciliation
 FROM source s
)
SELECT *,true AS signed_pdf_bytes_still_require_authorized_reverification,
false AS authorize_policy_booking_from_this_report
FROM checks;
