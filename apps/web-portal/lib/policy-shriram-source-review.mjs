/**
 * Independent Shriram Private Car source-review validator.
 * Purpose: preserve proved printed values without claiming an independently
 * verified insurer issuance date or permitting policy conversion.
 */
const CHECKS=[
 "insurer_product_verified","policy_number_verified","insured_name_verified",
 "coverage_dates_verified","printed_issuance_date_verified",
 "vehicle_plate_verified","vehicle_make_model_verified","vehicle_fuel_verified",
 "vehicle_year_and_capacity_verified","od_premium_printed",
 "tp_premium_printed","net_od_tp_reconciled","cgst_sgst_printed",
 "gross_net_tax_reconciled","cpa_printed",
 "liability_components_reconciled","original_issue_source_non_blank",
 "product_not_liability_only",
];
const FIELDS=new Set([
 "insurer_name","policy_product","policy_number","insured_name",
 "policy_start_date","policy_end_date","vehicle_registration_number",
 "vehicle_registration_status","vehicle_make","vehicle_model","vehicle_class",
 "vehicle_fuel_type","vehicle_manufacturing_year","vehicle_capacity",
 "od_premium","tp_premium","cpa_premium",
]);
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const cents=v=>Math.round(v*100);
const money=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<1e9
  &&Math.abs(v*100-cents(v))<0.00001;
const iso=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)
  &&Number.isFinite(Date.parse(v+"T00:00:00Z"))
  &&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;

export function classifyShriramSourceReview(payload,ids){
 const invalid="n8n_shriram_source_contract_invalid";
 if(!object(payload)||!object(ids)
    ||payload.contract_version!=="1"
    ||payload.intake_id!==ids.intakeId
    ||payload.document_id!==ids.documentId
    ||payload.request_id!==ids.requestId
    ||payload.parser_id!=="shriram_private_car_package_review_native_pdf"
    ||payload.parser_version!=="source-review-1"
    ||payload.extraction_method!=="native_pdf_text"
    ||payload.ok!==false||payload.validation_passed!==false
    ||payload.review_required!==true||payload.auto_finalize_allowed!==false
    ||payload.error_code!=="source_issuance_date_unverified"
    // Shared n8n review wrapper omits these two optional source metadata
    // flags. Missing is acceptable only for an explicit two-check date hold;
    // asserted "verified" or any issuance source is always rejected.
    ||(payload.issuance_verified!==undefined&&payload.issuance_verified!==false)
    ||(payload.issue_source!==undefined&&payload.issue_source!==null)
    ||!object(payload.checks)||Object.keys(payload.checks).length!==CHECKS.length
    ||CHECKS.some(k=>typeof payload.checks[k]!=="boolean")
    ||CHECKS.some(k=>payload.checks[k]!==(
      k!=="printed_issuance_date_verified"&&k!=="original_issue_source_non_blank"))
    ||!Array.isArray(payload.failed_checks)
    ||payload.failed_checks.join("|")!==
      "printed_issuance_date_verified|original_issue_source_non_blank"
    ||!Array.isArray(payload.warnings)
    ||payload.warnings.join("|")!==
      "Review required: printed_issuance_date_verified|Review required: original_issue_source_non_blank"
    ||!Array.isArray(payload.fields)||!object(payload.premium_components))
    return invalid;
 const fields=new Map();
 for(const field of payload.fields){
   if(!object(field)||!FIELDS.has(field.key)||fields.has(field.key)
      ||typeof field.value!=="string"||!field.value.trim()||field.value.length>300
      ||field.label!==field.key||field.page!==null||field.confidence!==null
      ||field.evidence!=="Shriram current PDF printed source; independent booking review required")
     return invalid;
   fields.set(field.key,field.value);
 }
 for(const key of ["insurer_name","policy_product","policy_number","insured_name",
   "policy_start_date","policy_end_date","vehicle_registration_number",
   "vehicle_registration_status","vehicle_make","vehicle_model","vehicle_class",
   "vehicle_fuel_type","vehicle_manufacturing_year","vehicle_capacity",
   "od_premium","tp_premium","cpa_premium"])
   if(!fields.has(key))return invalid;
 if(fields.get("insurer_name")!=="Shriram General Insurance Company Limited"
    ||fields.get("policy_product")!=="Private Car Package"
    ||fields.get("vehicle_class")!=="Private Car"
    ||fields.get("vehicle_registration_status")!=="registered"
    ||fields.get("vehicle_fuel_type")!=="CNG"
    ||!/^20\d{2}$/.test(fields.get("vehicle_manufacturing_year"))
    ||!iso(fields.get("policy_start_date"))||!iso(fields.get("policy_end_date"))
    ||fields.get("policy_start_date")>fields.get("policy_end_date")
    ||!/^[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4}$/.test(fields.get("vehicle_registration_number"))
    ||!(Number(fields.get("vehicle_capacity"))>0)
    ||fields.has("policy_issuance_date"))return invalid;
 const p=payload.premium_components;
 const keys=["od","tp","cpa","net","gst","gross","cgst","sgst","taxRegime"];
 if(Object.keys(p).sort().join("|")!==keys.sort().join("|")
    ||p.taxRegime!=="CGST_SGST"
    ||!keys.filter(k=>k!=="taxRegime").every(k=>money(p[k]))
    ||cents(p.od)+cents(p.tp)!==cents(p.net)
    ||cents(p.cgst)+cents(p.sgst)!==cents(p.gst)
    ||cents(p.net)+cents(p.gst)!==cents(p.gross)
    ||p.cpa>p.tp)return invalid;
 for(const [key,premium] of [["od_premium",p.od],["tp_premium",p.tp],["cpa_premium",p.cpa]]){
   const value=fields.get(key);
   if(!/^\d+(?:\.\d{1,2})?$/.test(value?.replaceAll(",","")??"")
      ||cents(Number(value.replaceAll(",","")))!==cents(premium))return invalid;
 }
 return "n8n_shriram_issuance_not_verified";
}
