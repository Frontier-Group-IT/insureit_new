/**
 * Learn reusable insurer/product field LABEL aliases, not extracted field values.
 * This is a proposal mechanism, not a way to change the current PDF or booking.
 */
const FIELD_KEYS = new Set([
  "insurer_name","policy_product","policy_number","policy_issuance_date",
  "policy_start_date","policy_end_date","insured_name",
  "vehicle_registration_number","vehicle_engine_number","vehicle_chassis_number",
  "vehicle_make","vehicle_model","vehicle_fuel_type","idv","od_premium",
  "tp_premium","cpa_premium"
]);
function cleanLabel(value) {
  if(typeof value!=="string" || value.length<3 || value.length>70 ||
     !/^[A-Za-z][A-Za-z ._()/:\\-]*$/.test(value)) throw new Error("unsafe_or_invalid_label");
  return value.normalize("NFKC").trim().replace(/\s+/g," ").toUpperCase();
}
/**
 * Safe, deterministic minor label variations. This is NOT fuzzy matching:
 * punctuation and "No." / "Number" are equivalent; unknown words are not.
 */
export function normalizeApprovedFieldLabel(value) {
  return cleanLabel(value).replace(/[:.]+$/g,"").replace(/[._/()-]+/g," ")
    .replace(/\bNO\b/g,"NUMBER").replace(/\s+/g," ").trim();
}
function scopedName(value) {
  if(typeof value!=="string" || !/^[a-zA-Z][a-zA-Z .&()-]{2,80}$/.test(value))
    throw new Error("invalid_rule_scope");
  return value.trim().replace(/\s+/g," ").toUpperCase();
}
export function proposeFieldLabelAlias({insurer,product,label,fieldKey,sourceCaseKind}) {
  const safeLabel=cleanLabel(label);
  const safeProvider=scopedName(insurer);
  const safeProduct=scopedName(product);
  if(!FIELD_KEYS.has(fieldKey)) throw new Error("unknown_field_key");
  if(!["verified_private_pdf","synthetic"].includes(sourceCaseKind))
    throw new Error("unverified_alias_source");
  // Intentional: no policy number, document text, extracted value, customer ID or VIN.
  return Object.freeze({
    status:"candidate",sourceCaseKind,insurer:safeProvider,product:safeProduct,
    label:safeLabel,fieldKey,bookingAuthority:false
  });
}
export function resolveApprovedFieldLabel({insurer,product,label},rules) {
  let query;
  try {query={insurer:scopedName(insurer),product:scopedName(product),label:normalizeApprovedFieldLabel(label)};}
  catch{return {status:"review",reason:"invalid_label_or_scope"};}
  const hits=[];
  for(const r of rules??[]) {
    if(!r || r.status!=="approved") continue;
    if(!FIELD_KEYS.has(r.fieldKey) || !Number.isSafeInteger(r.version) || r.version<1 ||
       !r.approval || !Array.isArray(r.approval.regressionCases) ||
       r.approval.regressionCases.length<2) continue;
    let storedLabel;
    try { storedLabel=normalizeApprovedFieldLabel(r.label); } catch { continue; }
    if(r.insurer===query.insurer && r.product===query.product && storedLabel===query.label)
      hits.push(r);
  }
  if(!hits.length) return {status:"review",reason:"no_approved_field_alias"};
  if(new Set(hits.map(x=>x.fieldKey)).size!==1)
    return {status:"review",reason:"ambiguous_field_alias"};
  const winner=hits.sort((a,b)=>b.version-a.version)[0];
  return {status:"mapped",fieldKey:winner.fieldKey,version:winner.version,
    // A mapping is never proof of the value or provenance.
    valueVerified:false,bookingAuthority:false};
}
