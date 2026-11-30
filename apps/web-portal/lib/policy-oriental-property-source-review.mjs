/**
 * Source-only admission for Oriental Bharat Sookshma Udyam Suraksha policy.
 * This is a PROPERTY policy; it must never enter the motor policy mapper.
 * No signing date inferred from coverage, receipt or PDF metadata.
 */
const CHECKS=[
 "issuer_evidenced","product_evidenced","policy_number_evidenced",
 "coverage_period_evidenced","insured_name_evidenced","sum_insured_evidenced",
 "property_risk_evidenced","printed_premium_components",
 "tax_components_reconciled","stamp_disposition_evidenced",
 "stock_schedule_evidenced","source_policy_schedule_present",
];
const FIELDS=new Set([
 "insurer_name","policy_product","policy_number","insured_name",
 "policy_start_date","policy_end_date","sum_insured","risk_location_type",
]);
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const currency=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0
  &&v<1e9&&Math.abs(v*100-Math.round(v*100))<0.00001;
const cents=v=>Math.round(v*100);
const validDay=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)
  &&Number.isFinite(Date.parse(v+"T00:00:00Z"))
  &&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;

export function classifyOrientalPropertyReview(value,ids){
 const invalid="n8n_oriental_property_source_contract_invalid";
 if(!object(value)||!object(ids)
    ||value.contract_version!=="1"
    ||value.intake_id!==ids.intakeId
    ||value.document_id!==ids.documentId
    ||value.request_id!==ids.requestId
    ||value.parser_id!=="oriental_bharat_sookshma_udyam_suraksha_native_pdf"
    ||value.parser_version!=="original-source-review-v1"
    ||value.extraction_method!=="native_pdf_text"
    ||value.ok!==false||value.validation_passed!==false
    ||value.review_required!==true||value.auto_finalize_allowed!==false
    ||value.error_code!=="n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha"
    ||!object(value.checks)||Object.keys(value.checks).length!==CHECKS.length
    ||CHECKS.some(k=>value.checks[k]!==true)
    ||!Array.isArray(value.failed_checks)
    ||value.failed_checks.length!==1
    ||value.failed_checks[0]!=="canonical_product_handoff_not_enabled"
    ||!Array.isArray(value.warnings)||value.warnings.length!==1
    ||value.warnings[0]!=="Review required: canonical_product_handoff_not_enabled"
    ||!Array.isArray(value.fields)||!object(value.premium_components))
    return invalid;
 const fields=new Map();
 for(const field of value.fields){
   if(!object(field)||!FIELDS.has(field.key)||fields.has(field.key)
      ||typeof field.value!=="string"||!field.value.trim()||field.value.length>300
      ||field.label!==field.key||field.confidence!==null||field.page!==null
      ||field.evidence!=="Original PDF text; signature date requires independent PDF CMS validation")
     return invalid;
   fields.set(field.key,field.value);
 }
 for(const k of FIELDS)if(!fields.has(k))return invalid;
 if(fields.get("insurer_name")!=="The Oriental Insurance Company Limited"
    ||fields.get("policy_product")!=="Bharat Sookshma Udyam Suraksha"
    ||fields.get("risk_location_type")!=="Insured premises"
    ||!/^\d{6}\/\d{2}\/\d{4}\/\d{3,5}$/.test(fields.get("policy_number"))
    ||!validDay(fields.get("policy_start_date"))
    ||!validDay(fields.get("policy_end_date"))
    ||fields.get("policy_start_date")>fields.get("policy_end_date")
    ||!Number.isFinite(Number(fields.get("sum_insured")))
    ||!(Number(fields.get("sum_insured"))>0)
    ||fields.has("policy_issuance_date")
    ||fields.has("vehicle_registration_number"))return invalid;
 const p=value.premium_components;
 if(Object.keys(p).sort().join("|")!==["net","stampDuty","gross","sgst","cgst"].sort().join("|")
    ||![p.net,p.stampDuty,p.gross,p.sgst,p.cgst].every(currency)
    ||Math.abs(cents(p.net)+cents(p.sgst)+cents(p.cgst)-cents(p.gross))>100
    ||p.stampDuty>1)return invalid;
 return "n8n_oriental_property_canonical_handoff_required";
}
