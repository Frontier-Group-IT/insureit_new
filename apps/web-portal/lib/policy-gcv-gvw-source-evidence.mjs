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
  if(!input.parserId||!Number.isSafeInteger(input.checksPassed)||input.checksPassed!==18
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


/**
 * READ-ONLY ORIGINAL PDF evidence adapter for ONE exact source layout.
 * United India's existing parser extracts the first value in the
 * "Fully Built / Diesel [CC] [GVW] [seats] Public" vehicle schedule.
 * Verify the SECOND numeric value using original GVW column headings.
 * Working n8n insurer parsing and the 18-check bridge remain unchanged.
 * Other GCV layouts require independently certified adapters.
 */
export function assessSourceBoundUiicGcvSchedule(input) {
  if (input?.parserId !== "united_india_gcv_native_pdf") {
    return {status:"review",reason:"uiic_schedule_parser_not_certified"};
  }
  if (input.checksPassed !== 18 || !Array.isArray(input.warnings)
      || input.warnings.length !== 0) {
    return {status:"review",reason:"uiic_schedule_extraction_unverified"};
  }
  const fields=Array.isArray(input.fields)?input.fields:[];
  const one=key=>fields.filter(f=>f.key===key);
  if (one("vehicle_class").length!==1
      || !isGcvVehicleClass(one("vehicle_class")[0].value)) {
    return {status:"review",reason:"uiic_schedule_class_unverified"};
  }
  if (["vehicle_capacity","policy_number","vehicle_chassis_number"].some(k=>one(k).length!==1)) {
    return {status:"review",reason:"uiic_schedule_source_identity_missing_or_duplicate"};
  }
  const cc=integer(one("vehicle_capacity")[0].value,100,30000);
  const policyNo=String(one("policy_number")[0].value??"").trim().toUpperCase();
  const chassis=String(one("vehicle_chassis_number")[0].value??"").trim().toUpperCase();
  if (cc===null || !/^[A-Z0-9]{10,35}$/.test(policyNo)
    || !/^[A-Z0-9]{12,28}$/.test(chassis)) {
    return {status:"review",reason:"uiic_schedule_vehicle_identity_invalid"};
  }
  const pages=Array.isArray(input.pages)?input.pages:[];
  if (!pages.length || pages.length>6
    || pages.some(p=>typeof p!=="string" || p.length>80000)) {
    return {status:"review",reason:"uiic_schedule_pdf_text_unavailable"};
  }
  const text=pages.join("\n").normalize("NFKC");
  if (!/\bUNITED\s+INDIA\s+INSURANCE\s+COMPANY\b/i.test(text)) {
    return {status:"review",reason:"uiic_schedule_insurer_source_mismatch"};
  }
  const policyClaims=[...text.matchAll(/\bPolicy\s*No\.?\s*:?\s*([A-Z0-9]{10,35})\b/gi)]
    .map(match=>match[1].toUpperCase());
  if (!policyClaims.includes(policyNo)) {
    return {status:"review",reason:"uiic_schedule_policy_source_mismatch"};
  }
  const starts=[...text.matchAll(/Particulars\s+of\s+Vehicle\s+Insured/gi)];
  if (starts.length!==1) {
    return {status:"review",reason:"uiic_schedule_vehicle_table_ambiguous"};
  }
  const after=text.slice(starts[0].index,starts[0].index+6000);
  const end=after.search(/Insured['’]s\s+Declared\s+Value/i);
  const table=end>=0?after.slice(0,end):after;
  const ids=table.toUpperCase().match(/[A-Z0-9]{12,28}/g)??[];
  if (!ids.includes(chassis)) {
    return {status:"review",reason:"uiic_schedule_chassis_source_mismatch"};
  }
  // Two *separately source-certified* United India schedule variants:
  // (1) Fully Built / Diesel [CC] [GVW] [seats] Public
  // (2) OPEN BODY / Diesel [year] [CC] [GVW], as printed in the real
  //     18/18-verified UIIC Tata Signa 3532 PDF. The values can be wrapped
  //     across multiple lines by the PDF text reader.
  // No general regex for arbitrary engine/fuel/model numbers is allowed.
  const rowFullyBuilt=/\bFully\s+Built\s*\/\s*Diesel\s+([\d,]{3,6})\s+([\d,]{4,7})\s+(\d{1,2})\s+Public\b/gi;
  const rowOpenBody=/\bOpen\s+Body\s*\/\s*Diesel\s+(20\d{2})\s+([\d,]{3,6})\s+([\d,]{4,7})\b/gi;
  const matches=[
    ...[...table.matchAll(rowFullyBuilt)].map(m=>({index:m.index,cc:m[1],gvw:m[2],seats:m[3],kind:"fully_built"})),
    ...[...table.matchAll(rowOpenBody)].map(m=>({index:m.index,cc:m[2],gvw:m[3],year:m[1],kind:"open_body"})),
  ];
  if (matches.length!==1) {
    return {status:"review",reason:"uiic_schedule_cc_gvw_row_ambiguous"};
  }
  const match=matches[0];
  const before=table.slice(0,match.index);
  const hasCcColumn=/\b(?:HP|H\.P\.)\s*\/\s*Cubic\s+Capacity\b/i.test(before);
  const hasGvwColumn=/\b(?:GVW|G\.V\.W\.|Gross\s+Vehicle\s+Weight)\b/i.test(before);
  if (!hasCcColumn || !hasGvwColumn) {
    return {status:"review",reason:"uiic_schedule_column_headings_unverified"};
  }
  // This multiline table includes the manufacturing year immediately before
  // the engine CC. Bind it to the existing 18-check extraction, too: a
  // different year could indicate an unrelated vehicle row.
  if(match.kind==="open_body"){
    const printedYear=one("vehicle_manufacturing_year");
    if(printedYear.length!==1||String(printedYear[0].value??"").trim()!==match.year)
      return {status:"review",reason:"uiic_schedule_year_source_mismatch"};
  }
  const rowCc=integer(match.cc,100,30000);
  const gvwKg=integer(match.gvw,700,120000);
  const seats=match.kind==="fully_built"?integer(match.seats,1,99):null;
  if (rowCc===null || gvwKg===null
      || (match.kind==="fully_built"&&seats===null)
      || (match.kind==="open_body"&&!/^20\d{2}$/.test(match.year??""))
      || rowCc!==cc || rowCc===gvwKg) {
    return {status:"review",reason:"uiic_schedule_cc_gvw_value_conflict"};
  }
  // Source, policy, chassis, headings, table row and numeric CC are bound.
  // Exact current signed PDF and document ID are verified by the fetcher.
  return {
    status:"certified",reason:"uiic_original_pdf_schedule_gvw_verified",
    gvwKg,engineCc:rowCc,
  };
}
