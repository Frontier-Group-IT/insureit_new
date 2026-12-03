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
 if(p.stampPaise!==0 || p.roundingPaise!==0 ||
    p.netPaise+p.taxPaise!==p.grossPaise)
   sqlCompat.push("agent_d_gross_equals_net_plus_igst_check_excludes_printed_rounding");
 if(layout==="iffco_cpm"&&!asText(r.projectSiteName))
   sqlCompat.push("agent_d_requires_projectName_not_printed_in_original");
 if(layout==="iffco_flexi"&&!asText(r.propertyCategory))
   sqlCompat.push("agent_d_property_risk_title_missing");
 // The existing SQL only allows current-month issuance. Source issue dates
 // for both originals are in November 2026, while release is December 2026.
 if(options.todayISO && /^\d{4}-\d\d-\d\d$/.test(options.todayISO) &&
    typeof f.issuanceDate==="string"&&
    f.issuanceDate.slice(0,7)!==options.todayISO.slice(0,7))
   sqlCompat.push("agent_d_current_month_only_issuance_gate_rejects_original");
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
