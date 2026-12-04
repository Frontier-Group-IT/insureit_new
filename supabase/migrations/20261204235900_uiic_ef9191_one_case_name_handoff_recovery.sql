-- INSUREIT: exact one-case UIIC motorcycle terminal claim after corrected
-- native PDF insured evidence was deployed, with no change to the immutable
-- original booking audit and no reset/retry of previous recovered cases.
-- This preserves canonical Convert, customer and vehicle identity checks.
DO $patch$
DECLARE
  old_def text;
  old_guard text := '  AND q.state=''exception'' AND q.exception_codes=ARRAY[''booking_review_required'']::text[]';
  new_guard text := $guard$  AND q.state='exception' AND (
    q.exception_codes=ARRAY['booking_review_required']::text[]
    OR (i.id='7e874e1e-37da-4cf1-9cb4-85bfd44e48e9'::uuid
        AND q.exception_codes=ARRAY['insured_name_mismatch']::text[])
  )$guard$;
  old_draft text := '  AND draft.revision=1 AND draft.draft_payload->>''vehicleClass''=''TWP''';
  new_draft text := $draft$  AND (
    (draft.revision=1 AND q.exception_codes=ARRAY['booking_review_required']::text[])
    OR (
      i.id='7e874e1e-37da-4cf1-9cb4-85bfd44e48e9'::uuid
      AND q.exception_codes=ARRAY['insured_name_mismatch']::text[]
      AND draft.revision=2
      AND coalesce(draft.draft_payload->>'insuredName','')=''
      AND i.matched_customer_id IS NULL
      -- The exact original-source evidence must be present ONCE and only
      -- once. This fixes an old empty draft; never invent an insured name.
      AND (
        SELECT count(*) FROM jsonb_array_elements(i.ocr_fields) field
        WHERE field->>'key'='insured_name'
          AND field->>'evidence'='UIIC original insured name'
          AND field->>'page' IS NULL
          AND length(trim(field->>'value')) BETWEEN 2 AND 120
          AND trim(field->>'value') ~ '^[[:alpha:]]'
          AND trim(field->>'value') !~* '^(N/A|NA|UNKNOWN|CUSTOMER|INSURED)$'
      )=1
      AND (SELECT count(*) FROM jsonb_array_elements(i.ocr_fields) field
           WHERE field->>'key'='insured_name')=1
      -- The shared mobile must not be treated as proof of identity. The
      -- production preflight established three DIFFERENT named customers
      -- sharing it, none matching this original PDF insured name.
      AND (SELECT count(*) FROM public.customers c
           WHERE right(regexp_replace(c.phone,'[^0-9]','','g'),10)
              =right(regexp_replace(i.customer_mobile,'[^0-9]','','g'),10))=3
      AND NOT EXISTS (
        SELECT 1 FROM public.customers c
        CROSS JOIN LATERAL (
          SELECT upper(regexp_replace(trim(field->>'value'),'[[:space:]]+',' ','g')) AS insured
          FROM jsonb_array_elements(i.ocr_fields) field
          WHERE field->>'key'='insured_name'
        ) pdf
        WHERE right(regexp_replace(c.phone,'[^0-9]','','g'),10)
           =right(regexp_replace(i.customer_mobile,'[^0-9]','','g'),10)
          AND (upper(regexp_replace(trim(coalesce(c.company_name,'')),'[[:space:]]+',' ','g'))=pdf.insured
            OR upper(regexp_replace(trim(coalesce(c.contact_name,'')),'[[:space:]]+',' ','g'))=pdf.insured)
      )
      -- Also guard the live current policy/vehicle register. These are
      -- pre-claim checks, not replacements for canonical transaction checks.
      AND NOT EXISTS (
        SELECT 1 FROM public.policies p
        WHERE upper(regexp_replace(coalesce(p.policy_no,''),'[^A-Za-z0-9]','','g'))
          =upper(regexp_replace((SELECT field->>'value' FROM jsonb_array_elements(i.ocr_fields) field
                        WHERE field->>'key'='policy_number'),'[^A-Za-z0-9]','','g'))
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.vehicles v
        WHERE upper(regexp_replace(coalesce(v.chassis_no,''),'[^A-Za-z0-9]','','g'))
          =upper(regexp_replace((SELECT field->>'value' FROM jsonb_array_elements(i.ocr_fields) field
                        WHERE field->>'key'='vehicle_chassis_number'),'[^A-Za-z0-9]','','g'))
         OR upper(regexp_replace(coalesce(v.vehicle_no,''),'[^A-Za-z0-9]','','g'))
          =upper(regexp_replace((SELECT field->>'value' FROM jsonb_array_elements(i.ocr_fields) field
                        WHERE field->>'key'='vehicle_registration_number'),'[^A-Za-z0-9]','','g'))
         OR upper(regexp_replace(coalesce(v.engine_no,''),'[^A-Za-z0-9]','','g'))
          =upper(regexp_replace((SELECT field->>'value' FROM jsonb_array_elements(i.ocr_fields) field
                        WHERE field->>'key'='vehicle_engine_number'),'[^A-Za-z0-9]','','g'))
      )
    )
  )
  AND draft.draft_payload->>'vehicleClass'='TWP'$draft$;
BEGIN
 SELECT pg_get_functiondef(p.oid) INTO old_def
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public'
   AND p.proname='claim_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1'
   AND pg_get_function_identity_arguments(p.oid)='p_operator_profile_id uuid, p_limit integer';
 IF old_def IS NULL OR md5(old_def)<>'3a89858584d753fa96bd0a3f661821e4' THEN
   RAISE EXCEPTION 'uiic_ef9191_claim_function_drift';
 END IF;
 IF (length(old_def)-length(replace(old_def,old_guard,'')))<>length(old_guard)
    OR (length(old_def)-length(replace(old_def,old_draft,'')))<>length(old_draft)
 THEN RAISE EXCEPTION 'uiic_ef9191_claim_anchors_missing_or_ambiguous'; END IF;
 -- Only add the exact EF9191 review-repair branch. Other cases and the
 -- pre-existing finisher/finalizer authorization are not modified.
 EXECUTE replace(replace(old_def,old_guard,new_guard),old_draft,new_draft);
END;
$patch$;
