/**
 * Conservative source-only GCV GVW verifier for existing n8n vehicle_capacity.
 * Not an insurer parser, not a model-based lookup and not an alternative to
 * signed PDF identity, extraction fingerprint or policy booking checks.
 */
export function isGcvVehicleClass(value) {
  return /^(?:GCV|GOODS\s+CARRYING\s+VEHICLE|GOODS\s+CARRIER)$/i.test(String(value ?? "").trim());
}

/** Defaults OFF. Enforcement also requires an explicit exact-intake canary
 * or independently approved global flag. Shadow never changes the booking. */
export function gcvGvwGuardMode({mode,intakeId,canaryIntakeIds="",enforceAll=false}={}) {
  if(mode==="shadow")return "shadow";
  if(mode!=="enforce")return "off";
  const allowed=String(canaryIntakeIds).split(",").map(v=>v.trim().toLowerCase())
    .filter(v=>/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v));
  return enforceAll===true||allowed.includes(String(intakeId??"").toLowerCase())
    ?"enforce":"off";
}

function integer(value,min,max){
  const raw=String(value??"").replace(/,/g,"").trim();
  if(!/^\d{1,6}(?:\.0+)?$/.test(raw))return null;
  const n=Number(raw);
  return Number.isSafeInteger(n)&&n>=min&&n<=max?n:null;
}
const GVW_PRINT=/\b(?:GVW|GROSS\s+VEHICLE\s+WEIGHT|GROSS\s+LADEN\s+WEIGHT)\b\s*(?:\(\s*KGS?\s*\))?\s*[:=\-]?\s*([\d,]{3,8})(?:\s*KGS?)?/gi;
const CC_PRINT=/\bENGINE\s+(?:CAPACITY|DISPLACEMENT)\s*(?:\(\s*CC\s*\))?\s*[:=\-]?\s*([\d,]{2,7})(?:\s*CC)?/i;
const CC_GVW_PAIR=/\b(?:ENGINE\s*)?CC\s*\/\s*GVW\s*(?:\(\s*KGS?\s*\))?\s*[:=]?\s*([\d,]{2,7})\s*\/\s*([\d,]{3,8})/i;
const RAW_PAIR=/^\s*([\d,]{2,7})\s*\/\s*([\d,]{3,8})\s*$/;
const RAW_SINGLE=/^\s*([\d,]{3,8})\s*(?:KG|KGS|CC)?\s*$/i;

/** A verified PDF field MUST explicitly print a labeled GVW value.
 * Never certify unlabeled CC, ambiguous slash values, or vehicle-model guesses.
 * The current n8n field contract remains unchanged: vehicle_capacity only.
 */
export function assessVerifiedGcvGvw(input){
  if(!isGcvVehicleClass(input.vehicleClass))return {status:"not_gcv",reason:"class_not_gcv"};
  if(!input.parserId||!Number.isSafeInteger(input.checksPassed)||input.checksPassed<=0
    ||!Array.isArray(input.warnings)||input.warnings.length)
    return {status:"review",reason:"n8n_source_unverified"};
  const fields=(input.fields??[]).filter(f=>f.key==="vehicle_capacity");
  if(fields.length!==1)return {status:"review",reason:"capacity_missing_or_duplicate"};
  const f=fields[0];
  const evidence=String(f.evidence??"").normalize("NFKC").replace(/\s+/g," ").trim();
  const raw=String(f.value??"").trim();
  const printedPair=evidence.match(CC_GVW_PAIR);
  const rawPair=raw.match(RAW_PAIR);
  const rawSingle=raw.match(RAW_SINGLE);
  const scalar=rawSingle?integer(rawSingle[1],100,120000):null;
  let gvwKg=null,engineCc=null;
  if(printedPair){
    engineCc=integer(printedPair[1],100,30000);
    gvwKg=integer(printedPair[2],300,120000);
    if(engineCc===null||gvwKg===null||engineCc===gvwKg)
      return {status:"review",reason:"invalid_source_cc_gvw_pair"};
  }else{
    const listed=[...evidence.matchAll(GVW_PRINT)]
      .map(m=>integer(m[1],300,120000));
    const unique=[...new Set(listed)];
    if(!unique.length)return {status:"review",reason:"gvw_label_and_value_missing"};
    if(unique.length!==1||unique[0]===null)
      return {status:"review",reason:"conflicting_or_invalid_gvw_evidence"};
    gvwKg=unique[0];
    const cc=evidence.match(CC_PRINT);
    if(cc){
      engineCc=integer(cc[1],100,30000);
      if(engineCc===null)return {status:"review",reason:"invalid_source_engine_cc"};
    }
  }
  if(rawPair){
    const first=integer(rawPair[1],100,30000);
    const second=integer(rawPair[2],300,120000);
    if(first===null||second!==gvwKg||(engineCc!==null&&first!==engineCc))
      return {status:"review",reason:"raw_capacity_conflicts_with_labeled_gvw"};
  }else if(scalar===null||(scalar!==gvwKg&&scalar!==engineCc)){
    return {status:"review",reason:"raw_capacity_conflicts_with_labeled_gvw"};
  }
  if(engineCc===gvwKg)return {status:"review",reason:"cc_gvw_equal_ambiguous"};
  return {status:"certified",reason:"printed_gvw_source_verified",gvwKg,engineCc:engineCc??null};
}

/** CAS preserves the existing OCR first-token mapping, only for certified
 * GCV cases in explicit enforce mode, before the corrected booking payload. */
export function draftMatchesCertifiedGcvSource(saved,raw,assessment){
  if(assessment?.status!=="certified")return false;
  const first=String(raw??"").replace(/,/g,"").match(/\d+(?:\.\d+)?/);
  return Boolean(first)&&String(saved??"").trim()===String(Number(first[0]));
}
