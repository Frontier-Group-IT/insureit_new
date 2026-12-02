-- Read-only, metadata-only legacy OCR cohort export for local analysis.
-- No policy/customer/document identifiers, no truth_fields, no PDF/OCR text.
-- Run only in an authorized private environment; never commit output.
select coalesce(json_agg(json_build_object(
  'truth_status', truth_status,
  'truth_source', truth_source,
  'cohort_role', cohort_role,
  'truth_verified_at', (truth_verified_at is not null),
  'truth_verified_by', (truth_verified_by is not null),
  'insurer_name', insurer_name,
  'policy_product', policy_product
) order by insurer_name, policy_product, cohort_role), '[]'::json)
from public.policy_ocr_benchmark_items;
