/** Review-only Oriental Miscellaneous Class D contract.
 * This guard validates n8n output independently; it NEVER grants booking.
 * The signed PDF and canonical vehicle mapper need separate certification.
 */
const CHECKS = [
  "insurer_name_evidenced", "exact_class_d_product_evidenced",
  "policy_number_evidenced", "insured_name_evidenced",
  "coverage_period_evidenced", "vehicle_registration_evidenced",
  "printed_gvw_evidenced", "printed_year_evidenced",
  "printed_fuel_evidenced", "idv_evidenced",
  "tp_tax_labels_evidenced", "printed_tp_components_evidenced",
  "net_premium_evidenced", "gross_tax_reconciled",
  "stamp_separately_printed", "signature_cryptography_verified",
];
const ALLOWED = new Set([
  "insurer_name","policy_product","policy_number","insured_name",
  "policy_start_date","policy_end_date","vehicle_registration_number",
  "vehicle_registration_status","vehicle_class","vehicle_gvw",
  "vehicle_manufacturing_year","vehicle_fuel_type","vehicle_capacity_cc","idv",
]);
const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
const money = n => typeof n === "number" && Number.isFinite(n)
  && n >= 0 && n < 1e9 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-5;
const cents = n => Math.round(n * 100);
const iso = d => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "")
  && !Number.isNaN(Date.parse(d+"T00:00:00Z"))
  && new Date(d+"T00:00:00Z").toISOString().slice(0,10) === d;

/** No policy is ever accepted: a valid review returns its specific hold code. */
export function classifyOrientalClassDReview(value, ids) {
  const bad = "n8n_oriental_class_d_source_contract_invalid";
  if(!object(value) || !object(ids) || value.contract_version !== "1"
    || value.intake_id !== ids.intakeId || value.document_id !== ids.documentId
    || value.request_id !== ids.requestId
    || value.parser_id !== "oriental_misc_class_d_package_native_pdf"
    || value.parser_version !== "oriental-class-d-source-review-v1"
    || value.extraction_method !== "native_pdf_text"
    || value.ok !== false || value.validation_passed !== false
    || value.review_required !== true || value.auto_finalize_allowed !== false
    || !object(value.checks) || Object.keys(value.checks).length !== CHECKS.length
    || CHECKS.some(k => !(k in value.checks) || typeof value.checks[k] !== "boolean")
    || value.checks.signature_cryptography_verified !== false
    || !CHECKS.slice(0,-1).every(k => value.checks[k] === true)
    || value.error_code !== "n8n_layout_untrained_oriental_misc_class_d_package"
    || !Array.isArray(value.failed_checks)
    || value.failed_checks.length !== 3
    || value.failed_checks[0] !== "signature_cryptography_verified"
    || value.failed_checks[1] !== "canonical_class_d_motor_handoff_not_certified"
    || value.failed_checks[2] !== "signed_issuance_date_must_be_verified_from_original_pdf"
    || !Array.isArray(value.warnings) || value.warnings.length !== 2
    || value.warnings[0] !== "Review required: canonical_class_d_motor_handoff_not_certified"
    || value.warnings[1] !== "Review required: signed_issuance_date_must_be_verified_from_original_pdf"
    || !Array.isArray(value.fields) || !object(value.premium_components))
    return bad;

  const fields = new Map();
  for(const f of value.fields) {
    if(!object(f) || !ALLOWED.has(f.key) || fields.has(f.key)
      || typeof f.value !== "string" || !f.value.trim() || f.value.length > 300
      || typeof f.label !== "string" || f.label !== f.key
      || f.confidence !== null || f.page !== null
      || f.evidence !== "Original Oriental Class D PDF schedule, requires independent CMS verification")
      return bad;
    fields.set(f.key, f.value);
  }
  for(const key of ["insurer_name","policy_product","policy_number",
      "insured_name","policy_start_date","policy_end_date",
      "vehicle_registration_number","vehicle_class","vehicle_gvw",
      "vehicle_manufacturing_year","vehicle_fuel_type","vehicle_capacity_cc","idv"])
    if(!fields.has(key)) return bad;
  if(fields.get("insurer_name") !== "The Oriental Insurance Company Limited"
    || fields.get("policy_product") !== "Miscellaneous Class D Vehicles Package"
    || fields.get("vehicle_class") !== "Miscellaneous Class D"
    || !/^\d{6}\/\d{2}\/20\d{2}\/\d{3,5}$/.test(fields.get("policy_number"))
    || !iso(fields.get("policy_start_date")) || !iso(fields.get("policy_end_date"))
    || fields.get("policy_end_date") < fields.get("policy_start_date")
    || !/^\d{3,5}$/.test(fields.get("vehicle_gvw"))
    || !/^20\d{2}$/.test(fields.get("vehicle_manufacturing_year"))
    || !/^\d{2,4}$/.test(fields.get("vehicle_capacity_cc"))
    || Number(fields.get("vehicle_capacity_cc")) <= 0
    || Number(fields.get("vehicle_gvw")) <= 0
    || fields.get("vehicle_fuel_type") !== "Diesel"
    || !/^\d+(?:\.\d{1,2})?$/.test(fields.get("idv").replaceAll(",",""))
    || Number(fields.get("idv").replaceAll(",","")) <= 0
    || fields.has("policy_issuance_date") || fields.has("vehicle_make") || fields.has("vehicle_model"))
    return bad;
  const p = value.premium_components;
  if(Object.keys(p).sort().join("|") !== ["od","tp","net","gst","gross","stampDuty","cpa"].sort().join("|")
    || ![p.od,p.tp,p.net,p.gst,p.gross,p.stampDuty,p.cpa].every(money)
    || cents(p.od)+cents(p.tp) !== cents(p.net)
    || cents(p.net)+cents(p.gst) !== cents(p.gross)
    || p.stampDuty > 1 || p.cpa > p.tp)
    return bad;
  return "n8n_oriental_class_d_canonical_handoff_required";
}

/** Read-only canonical premium candidate. The source validator must pass, and
 * independent current-PDF CMS verification and vehicle master preflight still
 * gate any eventual policy creation. This function makes NO writes.
 *
 * Printed TP INCLUDES owner-driver CPA and paid-driver liability.
 * Split only independently printed CPA, retain paid-driver liability in TP;
 * do not include stamp duty inside net or GST.
 */
export function mapOrientalClassDReviewPremium(value, ids) {
  const hold=classifyOrientalClassDReview(value,ids);
  if(hold!=="n8n_oriental_class_d_canonical_handoff_required")
    throw new Error("oriental_class_d_source_not_certified");
  const p=value.premium_components;
  const amount=v=>String(Math.round(v*100)/100);
  const tpWithoutCpa=(Math.round(p.tp*100)-Math.round(p.cpa*100))/100;
  if(tpWithoutCpa<0
    ||Math.round(p.od*100)+Math.round(tpWithoutCpa*100)+Math.round(p.cpa*100)
      !==Math.round(p.net*100))
    throw new Error("oriental_class_d_cpa_split_unreconciled");
  return {
    od:amount(p.od),addOnPremium:"0",tp:amount(tpWithoutCpa),
    cpa:amount(p.cpa),cpaOpted:p.cpa>0?"Yes":"No",
  };
}
