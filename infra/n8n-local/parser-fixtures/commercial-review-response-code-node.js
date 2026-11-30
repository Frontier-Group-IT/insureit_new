// Versioned snapshot of draft commercial response contract. No customer data.
// Workflow draft 67a20fd6-7a2c-4735-b3f8-7fcbbcbe571f; intentionally unpublished.
// Review-only commercial-motor response. No policy/customer/vehicle writes.
const result = $input.first()?.json ?? {};
const request = $('Validate Policy Intake Request').first().json;
const recognized = new Set(['new_india_cv_native_pdf','iffco_tokio_cv_native_pdf','go_digit_cv_native_pdf','united_india_gcv_native_pdf','united_india_gcv_punjab_split_gst_native_pdf','united_india_gcv_haryana_mahindra_split_gst_native_pdf','magma_private_car_package_native_pdf','national_private_car_liability_only_native_pdf','national_gcv_package_native_pdf','go_digit_jcb_new_unregistered_native_pdf','shriram_private_car_package_review_native_pdf','oriental_private_car_standalone_od_native_pdf','oriental_gccv_package_native_pdf','united_india_private_car_package_native_pdf','oriental_gccv_native_pdf']);
const checks = result.checks && typeof result.checks === 'object' && !Array.isArray(result.checks) ? result.checks : {};
const failedChecks = Object.entries(checks).filter(([key, passed]) => /^[a-z][a-z0-9_]{0,64}$/.test(key) && passed !== true).map(([key]) => key).slice(0,25);
const ok = recognized.has(result.parser_id) && result.ok === true && result.validation_passed === true
  && result.review_required === true && result.auto_finalize_allowed === false
  && Object.keys(checks).length > 0 && failedChecks.length === 0;
const fields = Array.isArray(result.fields) ? result.fields : [];
const warnings = Array.isArray(result.warnings) ? result.warnings.filter(x => typeof x === 'string').slice(0,30) : [];
 // Supplementary source-evidence blockers must not vanish merely because
 // the primary 18 checks passed. Only exact 'Review required: snake_case'
 // warnings become blocking diagnostics; informational warnings stay warnings.
 const warningFailures=warnings.map(w=>/^Review required:\\s*([a-z][a-z0-9_]{0,64})$/.exec(w)?.[1]).filter(Boolean);
 const finalFailedChecks=[...new Set([...failedChecks,...warningFailures])].slice(0,25);
 const finalOk=ok&&warnings.length===0&&finalFailedChecks.length===0;
return [{json:{
 contract_version:'1', intake_id:request.intake_id, document_id:request.document_id, request_id:request.request_id,
 ok:finalOk, validation_passed:finalOk, review_required:true, auto_finalize_allowed:false, extraction_method:'native_pdf_text',
 parser_id:recognized.has(result.parser_id) ? result.parser_id : 'non_tata_unrecognized_native_pdf',
 parser_version:result.parser_version, checks, failed_checks:finalFailedChecks,
 fields, warnings, premium_components:result.premium_components ?? {},
 ...(!finalOk ? {error_code:result.parser_id==='shriram_private_car_package_review_native_pdf'
  ?'source_issuance_date_unverified':'commercial_verification_failed'} : {}),
}}];
