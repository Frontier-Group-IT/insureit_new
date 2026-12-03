/**
 * Exact-five, read-only source admission gate. This is NOT a booking or an
 * insurer trust certificate. Validates the independent current-PDF verifier
 * result against an exact insurer/product/layout contract, not filenames.
 *
 * Real production onboarding additionally requires independently verified
 * current source bytes + immutable extraction fingerprint, canonical product
 * admission, actor, dates, customer, duplicate and authorized transaction.
 */
import {classifyAgentCNativePages} from "./agent-c-five-layout-native-source.mjs";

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
