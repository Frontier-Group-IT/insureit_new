/**
 * Exact evidence adapter for New India Assurance Motor originals.
 * n8n parser output is immutable. This adapter runs only after the parser
 * reports exactly one failed check (Rajasthan RTO-only registration prefix).
 * The PDF must independently contain that prefix, chassis and engine.
 */
const obj = value => value !== null && typeof value === "object" && !Array.isArray(value);
const compact = value => String(value).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
const WARNING_A="Registration evidence is missing or is not a recognized unregistered RTO prefix.";
const WARNING_B="Review required: registration_complete";
export const NIA_RAJASTHAN_RTO_RULE_ID="nia_rj_rto_only_unregistered_v1";
export const NIA_RAJASTHAN_RTO_CERTIFICATION_EVIDENCE="NIA original PDF confirms Rajasthan RTO-only prefix, chassis and engine; no plate";

export function certifyNiaRajasthanRtoOnlyPrefix(payload, originalPdfText) {
  if (!obj(payload)
    || payload.parser_id!=="new_india_cv_native_pdf"
    || payload.parser_version!=="non-tata-cv-v2"
    || payload.extraction_method!=="native_pdf_text"
    || payload.ok!==false || payload.validation_passed!==false
    || payload.review_required!==true || payload.auto_finalize_allowed!==false
    || !obj(payload.checks) || Object.keys(payload.checks).length!==16
    || payload.checks.registration_complete!==false
    || Object.entries(payload.checks).some(([k,v])=>k!=="registration_complete"&&v!==true)
    || !Array.isArray(payload.failed_checks) || payload.failed_checks.length!==1
    || payload.failed_checks[0]!=="registration_complete"
    || !Array.isArray(payload.warnings) || payload.warnings.length!==2
    || !payload.warnings.includes(WARNING_A) || !payload.warnings.includes(WARNING_B)
    || !Array.isArray(payload.fields) || typeof originalPdfText!=="string"
    || originalPdfText.length<100 || originalPdfText.length>1_000_000) return payload;

  const fields=payload.fields;
  if (fields.some(f=>!obj(f)||typeof f.key!=="string")) return payload;
  const values=new Map(fields.map(f=>[f.key,f.value]));
  if(values.size!==fields.length) return payload;
  const prefix=values.get("vehicle_registration_number");
  const year=values.get("vehicle_manufacturing_year");
  const vin=values.get("vehicle_chassis_number");
  const engine=values.get("vehicle_engine_number");
  if(typeof prefix!=="string" || !/^RJ-(?:0[1-9]|[1-9][0-9])$/.test(prefix)
    || values.get("vehicle_registration_status")!=="registration_pending"
    || typeof year!=="string" || !/^20[0-9]{2}$/.test(year)
    || typeof vin!=="string" || !/^[A-Z0-9]{12,20}$/.test(vin)
    || typeof engine!=="string" || !/^[A-Z0-9]{6,24}$/.test(engine)
    || !values.get("policy_number") || !values.get("insured_name")) return payload;

  const text=originalPdfText.replace(/\s+/g," ");
  // Only safe, regex-metacharacter-free literals match the prefix above.
  const printedRegistration=new RegExp(
    "\\b(?:registration|regn\\.?)\\s*(?:no\\.?|number)\\s*[:.\\-]*\\s*"+prefix+"(?![A-Za-z0-9])","i"
  );
  const source=compact(originalPdfText);
  if(!/NEW\s+INDIA\s+ASSURANCE/i.test(text.slice(0,5000))
    || !printedRegistration.test(text)
    || !source.includes(compact(vin))
    || !source.includes(compact(engine))) return payload;

  // Existing strict validator strips the RTO-only prefix from the persisted
  // registration plate; all other source fields and premiums stay unchanged.
  return {...payload,
    ok:true, validation_passed:true,
    checks:{...payload.checks,registration_complete:true},
    failed_checks:[],warnings:[],
    fields:fields.map(f=>f.key==="vehicle_registration_status"
      ?{...f,value:"unregistered",
        evidence:NIA_RAJASTHAN_RTO_CERTIFICATION_EVIDENCE}
      :f),
  };
}
