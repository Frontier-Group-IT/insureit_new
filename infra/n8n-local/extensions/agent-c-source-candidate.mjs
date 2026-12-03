/**
 * Exact-five, read-only source admission gate. This is NOT a booking or an
 * insurer trust certificate. Validates the independent current-PDF verifier
 * result against an exact insurer/product/layout contract, not filenames.
 *
 * Real production onboarding additionally requires independently verified
 * current source bytes + immutable extraction fingerprint, canonical product
 * admission, actor, dates, customer, duplicate and authorized transaction.
 */
import {classifyAgentCNativePages,parseAgentCCanonicalSourcePages} from "./agent-c-five-layout-native-source.mjs";

const ALLOWED=Object.freeze({
 "PIR-261202-41FF80":{line:"non_motor",layout:"iffco_cpm",
    insurer:/^IFFCO\s+Tokio$/i,product:/^Contractors Plant and Machinery$/i},
 "PIR-261202-9A7F7D":{line:"non_motor",layout:"iffco_flexi",
    insurer:/^IFFCO\s+Tokio$/i,product:/^Flexi Property Protector$/i},
 "PIR-261202-26A988":{line:"non_motor",layout:"iffco_marine",
    insurer:/^IFFCO\s+Tokio$/i,product:/^Marine Inland Specific Voyage$/i},
 "PIR-261202-D95E82":{line:"motor",layout:"sompo_car",
    insurer:/^Universal Sompo$/i,product:/^Private Car Package$/i},
 "PIR-261202-C18AE5":{line:"motor",layout:"oriental_class_d",
    insurer:/^Oriental Insurance$/i,product:/^Miscellaneous Class D Package$/i}
});
export const CASES=Object.freeze(Object.fromEntries(
 Object.entries(ALLOWED).map(([id,rule])=>[id,rule.line])
));
const present=v=>typeof v==="string"&&v.trim().length>0;
const date=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)
 &&!Number.isNaN(Date.parse(s+"T00:00:00Z"))
 &&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
const paise=v=>Number.isSafeInteger(v)&&v>=0;
const fail=(reason,layout=null)=>({eligible:false,route:"manual_review",layout,reason});

export function assessAgentCCandidate(intakeNumber,evidence){
 const rule=ALLOWED[intakeNumber];
 if(!rule)return fail("not_agent_c_intake");
 if(!evidence || evidence.sourceVerified!==true || evidence.currentDocumentMatched!==true
    ||!present(evidence.documentId)||!present(evidence.fingerprint))
  return fail("original_pdf_evidence_not_verified");
 if(evidence.businessLine!==rule.line)return fail("business_line_mismatch");

 const text=evidence.nativeText;
 if(!present(text))return fail("current_pdf_text_missing");
 const layout=classifyAgentCNativePages([text]);
 if(!layout)return fail("new_layout_not_source_trained");
 if(layout!==rule.layout)return fail("intake_insurer_product_layout_mismatch",layout);

 const f=evidence.fields;
 if(!f||!rule.insurer.test(String(f.insurer??""))
      ||!rule.product.test(String(f.product??"")))
  return fail("insurer_or_product_mismatch",layout);
 if(![f.policyNumber,f.insuredName].every(present)
      ||!date(f.issuanceDate)||!date(f.startDate))
  return fail("source_verified_identity_or_dates_missing",layout);
 if(layout==="iffco_marine"){
  if(f.expiryType!=="end_of_voyage"||f.endDate!==null&&f.endDate!==undefined&&f.endDate!=="")
   return fail("marine_event_expiry_not_source_matched",layout);
 }else if(!date(f.endDate)||f.endDate<f.startDate)
  return fail("source_verified_identity_or_dates_missing",layout);
 // Motor source schedules expose positive IDV. Engineering/property/marine
 // schedules expose a positive sum insured. These are distinct contracts;
 // never fabricate one from the other or silently ignore conflicting values.
 const isMotor=rule.line==="motor";
 const sourceAmount=isMotor?(f.idvPaise??f.sumInsuredPaise):f.sumInsuredPaise;
 if(!paise(sourceAmount)||sourceAmount===0)
  return fail(isMotor?"motor_idv_not_verified":"sum_insured_not_verified",layout);
 if(isMotor && f.idvPaise!==undefined && f.sumInsuredPaise!==undefined
    && f.idvPaise!==f.sumInsuredPaise)
  return fail("motor_idv_sum_insured_conflict",layout);

 const premium=evidence.premium??f.premium;
 const net=premium?.netPaise,tax=premium?.taxPaise,stamp=premium?.stampPaise??0,
       rounding=premium?.roundingPaise??0,gross=premium?.grossPaise;
 if(![net,tax,stamp,gross].every(paise)||!Number.isSafeInteger(rounding)
    ||Math.abs(rounding)>50||net+tax+stamp+rounding!==gross)
  return fail("premium_components_not_reconciled",layout);

 if(layout==="iffco_cpm"&&![f.equipmentSerial,f.riskLocation].every(present))
  return fail("cpm_equipment_risk_missing",layout);
 if(layout==="iffco_flexi"&&![f.occupancy,f.riskLocation].every(present))
  return fail("property_occupancy_risk_missing",layout);
 if(layout==="iffco_marine"&&![f.voyageFrom,f.voyageTo,f.transitMode].every(present))
  return fail("marine_route_evidence_missing",layout);
 if(layout==="sompo_car"||layout==="oriental_class_d"){
  const chassis=f.chassisNumber??f.registrationOrChassis;
  if(![chassis,f.engineNumber].every(present))
   return fail("motor_vehicle_identity_missing",layout);
 }
 return {eligible:true,layout,route:rule.line==="motor"
    ?"proposed_motor_verified_handoff":"proposed_non_motor_verified_handoff",
   reason:"requires_coordinator_canonical_integration",
   autoBookAllowed:false};
}


/**
 * Agent B integration-only STRICT current-original-PDF admission.
 * Never accepts caller-supplied parsed fields as the source of truth.
 * Runs the parser again on authenticated current PDF native pages and
 * compares any supplied draft attributes against that fresh result.
 *
 * Signature verification and source hash equality MUST be performed by
 * the external trusted source verifier; this pure function cannot prove
 * a checksum was computed on the actual live Storage bytes.
 */
export function assessAgentCParsedOriginal(intakeNumber,evidence){
 const rule=ALLOWED[intakeNumber];
 if(!rule)return fail("not_agent_c_intake");
 const pages=evidence?.pages;
 if(!Array.isArray(pages)||!pages.length||
    pages.some(x=>typeof x!=="string"||x.length===0))
   return fail("original_pdf_pages_missing");
 if(evidence?.sourceVerified!==true||evidence?.currentDocumentMatched!==true||
    evidence?.signatureBytesVerified!==true||
    !/^[a-f0-9]{64}$/i.test(String(evidence?.currentPdfSha256??""))||
    !present(evidence?.documentId)||!present(evidence?.fingerprint))
   return fail("original_pdf_evidence_not_verified");
 const extracted=parseAgentCCanonicalSourcePages(pages);
 if(!extracted?.ok||extracted?.layout!==rule.layout||
    extracted.businessLine!==rule.line)
  return fail("current_pdf_parser_or_product_mismatch",extracted?.layout??null);
 if(extracted.extractionIssues?.some(v=>[
    "source_tax_total_mismatch","source_taxable_value_mismatch",
    "source_base_addon_net_mismatch","source_sompo_od_addon_mismatch",
    "source_sompo_tp_cng_mismatch"].includes(v)))
   return fail("source_component_integrity_failed",rule.layout);
 if(evidence.businessLine!==rule.line)
   return fail("business_line_mismatch",rule.layout);
 // Explicit caller-supplied draft values must agree with current parser,
 // including falsey zero and null. Reject financial tampering even where
 // the arithmetic still balances.
 for(const [key,value]of Object.entries(evidence.fields??{})){
  if(!Object.hasOwn(extracted.fields,key))continue;
  if(extracted.fields[key]!==value)
   return fail("caller_field_differs_from_original_pdf",rule.layout);
 }
 for(const [key,value]of Object.entries(evidence.premium??{})){
  if(!Object.hasOwn(extracted.premium,key))continue;
  if(extracted.premium[key]!==value)
   return fail("caller_money_differs_from_original_pdf",rule.layout);
 }
 const a=assessAgentCCandidate(intakeNumber,{
   ...evidence,
   nativeText:pages.join("\n"),
   fields:extracted.fields,
   premium:extracted.premium
 });
 if(!a.eligible)return a;
 return {
  ...a,sourceFieldsBoundToCurrentParser:true,
  fieldEvidenceCount:Object.keys(extracted.sourceEvidence??{}).length+
    Object.keys(extracted.baselineFieldEvidence??{}).length,
  sourceAccountingIssues:extracted.extractionIssues??[],
  // Marine extraction may validate, but never become a canonical booking
  // candidate during the coordinator's Option B manual release.
  route:rule.layout==="iffco_marine"?"marine_manual_review_extraction_only":a.route,
  canonicalHandoffEligible:rule.layout!=="iffco_marine"&&
    !extracted.extractionIssues?.length,
  autoBookAllowed:false
 };
}
