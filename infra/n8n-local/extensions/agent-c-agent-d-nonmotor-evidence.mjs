/**
 * Agent C → Agent D source-only NON-MOTOR certified-evidence candidate.
 *
 * Exact two unattended-eligible layout families only. Outputs DATA for
 * independent server-side source verifier/Agent D, never inserts certified
 * evidence or calls a SQL finalizer. No customer/master/actor IDs are guessed.
 * D's current SQL constraints are checked as compatibility gates rather than
 * altering their transactional implementation.
 */
import {parseAgentCCanonicalSourcePages} from "./agent-c-five-layout-native-source.mjs";

const RULES=Object.freeze({
 "PIR-261202-41FF80":"iffco_cpm",
 "PIR-261202-9A7F7D":"iffco_flexi"
});
const asText=value=>typeof value==="string"&&value.trim()?value.trim():null;
const asPaise=value=>Number.isSafeInteger(value)?value:null;
const isoDate=value=>{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+"T00:00:00.000Z");
 return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===value?d:null;
};
/**
 * Mirrors Agent D's authenticated issuance window for SOURCE COMPATIBILITY.
 * This does NOT authorize booking, change the signed issuance date or certify
 * that a live PDF is the current source.
 */
export function evaluateAgentDIssuanceWindow(issuanceISO,todayISO){
 const issued=isoDate(issuanceISO),today=isoDate(todayISO);
 if(!issued||!today)return {compatible:false,reason:"issuance_window_date_invalid"};
 if(issued.valueOf()>today.valueOf())
  return {compatible:false,reason:"issuance_date_in_future"};
 if(issuanceISO.slice(0,7)===todayISO.slice(0,7))
  return {compatible:true,reason:null};
 const previousMonth=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth()-1,1))
  .toISOString().slice(0,7);
 if(issuanceISO.slice(0,7)===previousMonth&&today.getUTCDate()<=15)
  return {compatible:true,reason:null};
 return {compatible:false,reason:"agent_d_issuance_outside_approved_window"};
}
const riskProof=(source,key)=>{
 const p=source.sourceEvidence?.[key];
 return p&&Number.isInteger(p.page)?{page:p.page,label:p.label??null}:null;
};
export function mapAgentCToAgentDNonMotorEvidence(intakeNumber,pages,options={}){
 const layout=RULES[intakeNumber];
 const blocked=(reason)=>({ok:false,intakeNumber,reason,
  sourceEvidenceCandidate:null,autoBookAllowed:false,productionWriteAllowed:false});
 if(!layout)return blocked("not_agent_d_non_motor_intake");
 if(!Array.isArray(pages)||!pages.length||
    pages.some(x=>typeof x!=="string"||!x.length))
  return blocked("individual_original_pdf_pages_required");
 const x=parseAgentCCanonicalSourcePages(pages);
 if(!x.ok||x.layout!==layout||x.businessLine!=="non_motor")
  return blocked("product_or_source_parser_mismatch");
 if((x.extractionIssues??[]).some(v=>/mismatch|conflict/.test(v)))
  return blocked("source_money_or_field_conflict");
 const f=x.fields??{},r=x.sourceRisk??{},p=x.premium??{};
 const risk=layout==="iffco_cpm"?{
  riskTitle:asText(r.equipmentModel??r.machineType),
  machineType:asText(r.machineType),
  riskLocation:asText(f.riskLocation),
  projectName:asText(r.projectSiteName), // Blank on original: do not label equipment model a project.
  equipmentSerial:asText(f.equipmentSerial),
  equipmentModel:asText(r.equipmentModel),
  equipmentEngine:asText(r.equipmentEngineNumber),
  manufacturingYear:asText(r.equipmentYear),
  financier:asText(r.financier),
  coverLimitsPaise:{
   basic:asPaise(r.basicCoverLimitPaise),stfi:asPaise(r.stfiCoverLimitPaise),
   earthquake:asPaise(r.earthquakeCoverLimitPaise),
   floater:asPaise(r.floaterCoverLimitPaise),
   thirdPartyLiability:asPaise(r.thirdPartyLiabilityLimitPaise),
   ownerSurrounding:asPaise(r.ownerSurroundingPropertyLimitPaise),
   debrisRemoval:asPaise(r.debrisRemovalLimitPaise)
  }
 }:{
  riskTitle:asText(r.propertyCategory),
  riskPremises:asText(r.riskPremises),
  occupancy:asText(f.occupancy),
  riskLocation:asText(f.riskLocation),
  occupancyType:asText(f.occupancy),
  premises:asText(r.riskPremises),
  propertyItemSumInsuredPaise:asPaise(r.propertyItemSumInsuredPaise),
  insuredPerils:{
   fire:asText(r.fireCover),earthquake:asText(r.earthquakeCover),
   terrorism:asText(r.terrorismCover),
   stormFlood:asText(r.stormFloodCover)
  },
  selectedAddOns:asText(r.addOnSelection)
 };
 const sourceEvidence={
  policyNumber:x.baselineFieldEvidence?.policyNumber??null,
  insuredName:x.baselineFieldEvidence?.insuredName??null,
  issuanceDate:x.baselineFieldEvidence?.issuanceDate??null,
  startDate:x.baselineFieldEvidence?.startDate??null,
  endDate:x.baselineFieldEvidence?.endDate??null,
  riskLocation:riskProof(x,"riskLocation"),
  equipmentSerial:riskProof(x,"equipmentSerial"),
  projectSiteName:riskProof(x,"projectSiteName"),
  premiumTax:riskProof(x,"igstPaise"),
  ...x.sourceEvidence
 };
 const exactAccount=[p.netPaise,p.taxPaise,p.stampPaise,p.roundingPaise,p.grossPaise]
  .every(Number.isSafeInteger)&&
  p.netPaise+p.taxPaise+p.stampPaise+p.roundingPaise===p.grossPaise;
 const candidate={
  product_key:layout,insured_name:asText(f.insuredName),
  policy_number:asText(f.policyNumber),
  issuance_date:asText(f.issuanceDate),
  start_date:asText(f.startDate),end_date:asText(f.endDate),
  sum_insured_paise:asPaise(f.sumInsuredPaise),
  net_paise:asPaise(p.netPaise),igst_paise:asPaise(p.taxPaise),
  stamp_paise:asPaise(p.stampPaise),
  rounding_paise:asPaise(p.roundingPaise),
  gross_paise:asPaise(p.grossPaise),
  risk,source_evidence:sourceEvidence,
  // Agent D certified evidence foreign keys MUST be supplied only after
  // private verifier and existing customer/partner/master resolution.
  intake_id:null,document_id:null,extraction_fingerprint:null,
  pdf_sha256:null,parser_id:null,parser_revision:null,
  operator_profile_id:null,customer_id:null,insurer_id:null,
  intermediary_id:null,rm_employee_id:null,issuance_provenance:null
 };
 const sqlCompat=[];
 // Latest Agent D SQL #5474 accepts separately signed -50..50 paise rounding
 // and uses actual machineType/equipmentSerial instead of a made-up project.
 if(p.stampPaise!==0 || !Number.isSafeInteger(p.roundingPaise) ||
    p.roundingPaise < -50 || p.roundingPaise > 50 ||
    p.netPaise+p.taxPaise+p.roundingPaise!==p.grossPaise)
   sqlCompat.push("agent_d_source_rounding_outside_approved_range_or_total");
 if(layout==="iffco_flexi"&&!asText(r.propertyCategory))
   sqlCompat.push("agent_d_property_risk_title_missing");
 // Agent D permits current-month issue dates and prior-month dates only
 // through the 15th inclusive. This check never sets booking authorization.
 if(options.todayISO!==undefined){
  const window=evaluateAgentDIssuanceWindow(f.issuanceDate,options.todayISO);
  if(!window.compatible)sqlCompat.push(window.reason);
 }
 const missingSource=[];
 for(const key of ["policy_number","insured_name","issuance_date","start_date",
  "end_date","sum_insured_paise","net_paise","igst_paise","gross_paise"]){
  if(candidate[key]===null)missingSource.push(key);
 }
 if(!asText(risk.riskLocation))missingSource.push("risk.riskLocation");
 if(layout==="iffco_cpm"&&!asText(risk.equipmentSerial))
  missingSource.push("risk.equipmentSerial");
 if(layout==="iffco_flexi"&&(!asText(risk.riskTitle)||!asText(risk.occupancyType)))
  missingSource.push("risk.riskTitle_or_occupancyType");
 return {
  ok:missingSource.length===0&&exactAccount,
  intakeNumber,layout,sourceEvidenceCandidate:candidate,
  evidenceFieldKeys:Object.keys(sourceEvidence).filter(k=>sourceEvidence[k]!==null),
  sourceFieldMissing:missingSource,
  moneySourceReconciled:exactAccount,
  agentDSqlCompatibilityHolds:sqlCompat,
  externalCertificationMissing:[
   "trusted_current_original_pdf_sha256_and_signature",
   "exact_queue_document_parser_revision_fingerprint",
   "authorized_customer_mobile_identity_and_customer_id",
   "active_operator_intermediary_rm_and_insurer_master",
   "original_source_provenance_and_booking_transaction_permission"
  ],
  sourceOnly:true,certifiedForDatabaseInsert:false,
  autoBookAllowed:false,productionWriteAllowed:false
 };
}
