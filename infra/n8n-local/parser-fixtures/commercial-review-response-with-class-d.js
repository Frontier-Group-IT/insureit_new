// Review-only commercial-motor response. No policy/customer/vehicle writes.
const result = $input.first()?.json ?? {};
const request = $('Validate Policy Intake Request').first().json;
const recognized = new Set(['new_india_cv_native_pdf','iffco_tokio_cv_native_pdf','go_digit_cv_native_pdf','united_india_gcv_native_pdf','united_india_gcv_punjab_split_gst_native_pdf','united_india_gcv_haryana_mahindra_split_gst_native_pdf','magma_private_car_package_native_pdf','national_private_car_liability_only_native_pdf','national_gcv_package_native_pdf','go_digit_jcb_new_unregistered_native_pdf','shriram_private_car_package_review_native_pdf','oriental_private_car_standalone_od_native_pdf','oriental_gccv_package_native_pdf','united_india_private_car_package_native_pdf','oriental_gccv_native_pdf','oriental_two_wheeler_package_native_pdf','oriental_bharat_sookshma_udyam_suraksha_native_pdf','oriental_misc_class_d_package_native_pdf']);
// Mirror the named evidence contract enforced by policy-nontata-commercial-n8n.ts.
const uiicBaseChecks = [
  'insurer_verified','policy_identity_verified','insured_name_verified',
  'policy_start_end_verified','issuance_date_evidenced','vehicle_identification_verified',
  'vehicle_make_model_verified','vehicle_class_verified','vehicle_registration_printed',
  'vehicle_idv_verified','od_tp_components_printed','net_od_tp_reconciled',
  'gst_independently_evidenced','gross_net_tax_reconciled',
];
const uiicExtraByParser = new Map([
  ['united_india_gcv_native_pdf',['uiic_layout','igst_components_printed','stamp_accounting_disclosed','stamp_charge_reconciled']],
  ['united_india_gcv_punjab_split_gst_native_pdf',['uiic_layout','split_cgst_sgst_components_printed','stamp_accounting_disclosed','stamp_charge_reconciled']],
  ['united_india_gcv_haryana_mahindra_split_gst_native_pdf',['uiic_layout','split_cgst_sgst_components_printed','stamp_accounting_disclosed','stamp_charge_reconciled']],
]);
const uiicExpectedChecks = uiicExtraByParser.has(result.parser_id)
  ? [...uiicBaseChecks,...uiicExtraByParser.get(result.parser_id)] : null;
const checks = result.checks && typeof result.checks === 'object' && !Array.isArray(result.checks) ? result.checks : {};
const failedChecks = Object.entries(checks).filter(([key, passed]) => /^[a-z][a-z0-9_]{0,64}$/.test(key) && passed !== true).map(([key]) => key).slice(0,25);
const orientalReviewOnly = new Set(['oriental_two_wheeler_package_native_pdf','oriental_bharat_sookshma_udyam_suraksha_native_pdf','oriental_misc_class_d_package_native_pdf']);
const ok = recognized.has(result.parser_id) && !orientalReviewOnly.has(result.parser_id) && result.ok === true && result.validation_passed === true
  && result.review_required === true && result.auto_finalize_allowed === false
  && Object.keys(checks).length > 0
  && (!uiicExpectedChecks || (Object.keys(checks).length === uiicExpectedChecks.length
    && uiicExpectedChecks.every(key => Object.prototype.hasOwnProperty.call(checks,key))))
  && Object.entries(checks).every(([key, passed]) => /^[a-z][a-z0-9_]{0,64}$/.test(key) && passed === true)
  && failedChecks.length === 0;
const fields = Array.isArray(result.fields) ? result.fields : [];
const sourceWarnings = Array.isArray(result.warnings) ? result.warnings : [];
const warnings = sourceWarnings.filter(x => typeof x === 'string').slice(0,30);
// Even a malformed or truncated review warning is a hold, never a clean result.
const malformedReviewWarnings = sourceWarnings.some(w => typeof w !== 'string'
  || (/^Review required:/i.test(w) && !/^Review required:\s*([a-z][a-z0-9_]{0,64})$/.test(w)));
const droppedReviewWarnings = sourceWarnings.length > 30;
 // Exact supplemental source blockers become machine-readable failures.
 const warningFailures=warnings.map(w=>/^Review required:\s*([a-z][a-z0-9_]{0,64})$/.exec(w)?.[1]).filter(Boolean);
 const finalFailedChecks=[...new Set([...failedChecks,...warningFailures])].slice(0,25);
 const finalOk=ok&&finalFailedChecks.length===0
  && !malformedReviewWarnings && !droppedReviewWarnings;
 const knownOrientalLayoutErrors=new Set([
  'n8n_layout_untrained_oriental_misc_class_d_package',
  'n8n_layout_untrained_oriental_two_wheeler_package',
  'oriental_gccv_product_layout_mismatch',
  'oriental_issuer_not_verified',
 ]);
 const responseError=orientalReviewOnly.has(result.parser_id)&&result.ok===false
  ?(result.parser_id==='oriental_two_wheeler_package_native_pdf'
     ?'n8n_layout_untrained_oriental_two_wheeler_package'
     :result.parser_id==='oriental_misc_class_d_package_native_pdf'
       ?'n8n_layout_untrained_oriental_misc_class_d_package'
       :'n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha')
  :result.parser_id==='oriental_gccv_native_pdf'
  &&knownOrientalLayoutErrors.has(result.error_code)&&result.ok===false&&fields.length===0
  ?result.error_code
  :result.parser_id==='shriram_private_car_package_review_native_pdf'
   &&result.ok===false&&new Set(['source_issuance_date_unverified','source_issuance_date_conflict','source_review_required']).has(result.error_code)
   ?result.error_code:'commercial_verification_failed';
return [{json:{
 contract_version:'1', intake_id:request.intake_id, document_id:request.document_id, request_id:request.request_id,
 ok:finalOk, validation_passed:finalOk, review_required:true, auto_finalize_allowed:false, extraction_method:'native_pdf_text',
 parser_id:recognized.has(result.parser_id) ? result.parser_id : 'non_tata_unrecognized_native_pdf',
 parser_version:result.parser_version, checks, failed_checks:finalFailedChecks,
 fields, warnings, premium_components:result.premium_components ?? {},
 ...(!finalOk ? {error_code:responseError} : {}),
}}];
