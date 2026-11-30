/**
 * Exact source-review contract for Oriental Motorised Two-Wheelers Package.
 * Does NOT authorize booking or infer issuance date from policy coverage.
 * Source evidence is independent from the canonical motor mapper.
 */
const CHECKS=[
  "issuer_evidenced","product_evidenced","policy_number_evidenced",
  "coverage_period_evidenced","vehicle_registration_evidenced",
  "engine_chassis_evidenced","manufacturer_model_evidenced",
  "vehicle_year_fuel_capacity_evidenced","idv_evidenced",
  "premium_line_items_evidenced","printed_premium_labels_evidenced",
  "od_tp_reconciled","tax_components_reconciled",
  "pa_liability_itemized","source_policy_schedule_present",
];
const FIELDS=new Set([
  "insurer_name","policy_product","policy_number","insured_name",
  "policy_start_date","policy_end_date","vehicle_registration_number",
  "vehicle_registration_status","vehicle_engine_number","vehicle_chassis_number",
  "vehicle_make","vehicle_model","vehicle_class","vehicle_fuel_type",
  "vehicle_manufacturing_year","vehicle_capacity","idv",
]);
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const money=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<1e9
  &&Math.abs(x*100-Math.round(x*100))<0.00001;
const cents=x=>Math.round(x*100);
const day=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)
  &&Number.isFinite(Date.parse(x+"T00:00:00Z"))
  &&new Date(x+"T00:00:00Z").toISOString().slice(0,10)===x;

export function classifyOrientalTwoWheelerReview(value,ids){
  const invalid="n8n_oriental_two_wheeler_source_contract_invalid";
  if(!object(value)||!object(ids)||value.contract_version!=="1"
    ||value.intake_id!==ids.intakeId||value.document_id!==ids.documentId
    ||value.request_id!==ids.requestId
    ||value.parser_id!=="oriental_two_wheeler_package_native_pdf"
    ||value.parser_version!=="original-source-review-v1"
    ||value.extraction_method!=="native_pdf_text"
    ||value.ok!==false||value.validation_passed!==false
    ||value.review_required!==true||value.auto_finalize_allowed!==false
    ||value.error_code!=="n8n_layout_untrained_oriental_two_wheeler_package"
    ||!object(value.checks)||Object.keys(value.checks).length!==CHECKS.length
    ||CHECKS.some(k=>value.checks[k]!==true)
    ||!Array.isArray(value.failed_checks)||value.failed_checks.length!==1
    ||value.failed_checks[0]!=="canonical_product_handoff_not_enabled"
    ||!Array.isArray(value.warnings)||value.warnings.length!==1
    ||value.warnings[0]!=="Review required: canonical_product_handoff_not_enabled"
    ||!Array.isArray(value.fields)||!object(value.premium_components))
    return invalid;
  const fields=new Map();
  for(const f of value.fields){
    if(!object(f)||!FIELDS.has(f.key)||fields.has(f.key)
      ||typeof f.value!=="string"||!f.value.trim()||f.value.length>300
      ||f.label!==f.key||f.confidence!==null||f.page!==null
      ||f.evidence!=="Original PDF text; signature date requires independent PDF CMS validation")
      return invalid;
    fields.set(f.key,f.value);
  }
  for(const k of ["insurer_name","policy_product","policy_number","insured_name",
    "policy_start_date","policy_end_date","vehicle_registration_number",
    "vehicle_registration_status","vehicle_engine_number","vehicle_chassis_number",
    "vehicle_make","vehicle_model","vehicle_class","vehicle_fuel_type",
    "vehicle_manufacturing_year","vehicle_capacity","idv"])
    if(!fields.has(k))return invalid;
  if(fields.get("insurer_name")!=="The Oriental Insurance Company Limited"
    ||fields.get("policy_product")!=="Two Wheeler Package"
    ||fields.get("vehicle_class")!=="Two Wheeler"
    ||fields.get("vehicle_registration_status")!=="registered"
    ||!day(fields.get("policy_start_date"))||!day(fields.get("policy_end_date"))
    ||fields.get("policy_start_date")>fields.get("policy_end_date")
    ||!/^\d{6}\/\d{2}\/\d{4}\/\d{3,5}$/.test(fields.get("policy_number"))
    ||!/^[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4}$/.test(fields.get("vehicle_registration_number"))
    ||!/^20\d{2}$/.test(fields.get("vehicle_manufacturing_year"))
    ||!["PETROL","DIESEL","CNG","ELECTRIC"].includes(fields.get("vehicle_fuel_type")?.toUpperCase())
    ||!(Number(fields.get("vehicle_capacity"))>0)
    ||!(Number(fields.get("idv"))>0)
    ||fields.has("policy_issuance_date"))return invalid;
  const p=value.premium_components;
  const names=["od","tp","net","cgst","sgst","gross","stampDuty","cpa","passengerPa","rsa"];
  if(Object.keys(p).sort().join("|")!==names.sort().join("|")
    ||!names.every(k=>money(p[k]))
    ||cents(p.od)+cents(p.tp)!==cents(p.net)
    ||cents(p.net)+cents(p.cgst)+cents(p.sgst)!==cents(p.gross)
    ||p.cpa+p.passengerPa>p.tp||p.stampDuty>1)
    return invalid;
  return "n8n_oriental_two_wheeler_canonical_handoff_required";
}

/** Review-only canonical premium allocation from an exactly validated
 * Oriental Two Wheeler source. Source RSA belongs to OD add-ons, not TP;
 * owner-driver CPA is already included inside the printed TP total.
 * Passenger liability remains inside TP. No booking is performed.
 */
export function mapOrientalTwoWheelerReviewPremium(value,ids){
 if(classifyOrientalTwoWheelerReview(value,ids)
   !=="n8n_oriental_two_wheeler_canonical_handoff_required")
   throw new Error("oriental_two_wheeler_source_not_certified");
 const p=value.premium_components;
 const cents=v=>Math.round(v*100);
 const baseOd=cents(p.od)-cents(p.rsa);
 const tpWithoutCpa=cents(p.tp)-cents(p.cpa);
 if(baseOd<0||tpWithoutCpa<0
   ||baseOd+cents(p.rsa)+tpWithoutCpa+cents(p.cpa)!==cents(p.net))
   throw new Error("oriental_two_wheeler_premium_allocation_invalid");
 const money=v=>String(v/100);
 return {
   od:money(baseOd),addOnPremium:money(cents(p.rsa)),
   tp:money(tpWithoutCpa),cpa:money(cents(p.cpa)),
   cpaOpted:p.cpa>0?"Yes":"No",
 };
}
