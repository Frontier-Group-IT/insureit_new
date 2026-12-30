/**
 * Agent C → Agent D exact Motor preflight SOURCE candidate.
 * Pure parser output for Agent D's evaluateAgentDCanonicalRoute contract.
 * No fake actor/source/master/booking checks, no calls to Motor finalizer.
 */
import {parseAgentCCanonicalSourcePages} from "./agent-c-five-layout-native-source.mjs";
const MAPPED=Object.freeze({
 "PIR-261202-D95E82":Object.freeze({layout:"sompo_car",product:"sompo_private_car"}),
 "PIR-261202-C18AE5":Object.freeze({layout:"oriental_class_d",product:"oriental_class_d"})
});
const txt=x=>typeof x==="string"&&x.trim()?x.trim():null;
export function mapAgentCToAgentDMotorPreflight(intakeNumber,pages){
 const rule=MAPPED[intakeNumber];
 const fail=reason=>({ok:false,intakeNumber,reason,autoBookAllowed:false});
 if(!rule)return fail("not_assigned_agent_c_motor_intake");
 if(!Array.isArray(pages)||!pages.length||pages.some(p=>typeof p!=="string"||!p.length))
  return fail("individual_current_pdf_pages_missing");
 const p=parseAgentCCanonicalSourcePages(pages);
 if(!p.ok||p.layout!==rule.layout||p.businessLine!=="motor")
  return fail("current_pdf_motor_product_mismatch");
 const f=p.fields??{},m=p.motor??{},pr=p.premium??{},r=p.sourceRisk??{};
 const sum=[pr.netPaise,pr.taxPaise,pr.stampPaise,pr.roundingPaise,pr.grossPaise];
 const financial= sum.every(Number.isSafeInteger)&&sum[0]+sum[1]+sum[2]+sum[3]===sum[4];
 const sourceFields={
  insurer:txt(f.insurer),policyNumber:txt(f.policyNumber),
  insured:txt(f.insuredName),
  registrationNumber:txt(f.registration),
  chassisNumber:txt(f.chassisNumber),engineNumber:txt(f.engineNumber),
  vehicleMake:txt(r.make??r.manufacturer),
  vehicleModel:txt(r.model??r.vehicleModel),
  vehicleClassPrinted:txt(r.sourceVehicleClassName)??(rule.layout==="sompo_car"?"Private Car":null),
  vehicleBody:txt(r.bodyType),fuel:txt(r.fuel),
  manufacturingYear:txt(r.manufactureYear),
  vehicleIDVPaise:Number.isSafeInteger(f.idvPaise)?f.idvPaise:null,
  odPaise:Number.isSafeInteger(m.odPaise)?m.odPaise:null,
  tpPaise:Number.isSafeInteger(m.tpPaise)?m.tpPaise:null,
  cpaPaise:Number.isSafeInteger(m.cpaPaise)?m.cpaPaise:null,
  printedStampPaise:Number.isSafeInteger(m.printedStampDutyPaise)?m.printedStampDutyPaise:null,
  issuanceDate:txt(f.issuanceDate),startDate:txt(f.startDate),endDate:txt(f.endDate),
  printedGSTHeads:p.sourceTaxHeads
 };
 const sourceMissing=Object.entries(sourceFields).filter(([k,v])=>
  ["insurer","policyNumber","insured","registrationNumber","chassisNumber",
   "engineNumber","vehicleMake","vehicleModel","fuel","manufacturingYear",
   "vehicleIDVPaise","odPaise","tpPaise","cpaPaise",
   "issuanceDate","startDate","endDate"].includes(k) && v===null).map(([k])=>k);
 const taxBasis=rule.layout==="sompo_car"?"total_only_heads_blank":"printed_igst_with_other_heads_unknown";
 const holds=[
  ...sourceMissing.map(k=>"source_motor_field_missing:"+k),
  ...((p.extractionIssues??[]).filter(x=>x!=="source_tax_head_unverified")),
  ...(rule.layout==="sompo_car"?["sompo_tax_head_allocation_requires_authorized_rule"]:[]),
  ...(rule.layout==="oriental_class_d"?["oriental_motor_product_class_master_not_resolved"]:[]),
  "separate_tp_coverage_period_not_independently_proven",
  "authenticated_current_source_and_original_signature_not_verified_by_this_module",
  "customer_partner_actor_duplicate_and_ledger_authorization_unresolved",
  "vehicle_master_id_and_owner_conflicts_require_authorized_check"
 ];
 const dPreflight={
  intakeNumber,businessLine:"Motor",verifiedProduct:rule.product,
  issuanceDate:txt(f.issuanceDate),startDate:txt(f.startDate),
  endDate:txt(f.endDate),money:{
   netPaise:pr.netPaise,taxPaise:pr.taxPaise,
   stampPaise:pr.stampPaise,roundingPaise:pr.roundingPaise,
   grossPaise:pr.grossPaise,sourceReconciled:financial,
   taxBasisVerified:false
  },
  // Agent D must populate these ONLY from its own protected verifier and DB.
  sourceCertified:false,currentPdfSha256:null,currentDocumentMatched:false,
  extractionFingerprintMatched:false,
  actorAuthorized:false,partnerRmAuthorized:false,
  customerIdentityVerified:false,customerConflict:null,
  policyDuplicateAbsent:false,ledgerUnclaimed:false,
  datesSourceVerified:false,evidencePreserved:false,
  insurerMasterVerified:false,productMasterVerified:false,
  vehicleIdentityVerified:false,vehicleOwnerConflict:null,
  registrationOrChassisVerified:false,motorProductClassVerified:false,
  cpaSourceVerified:false,coveragePeriodsVerified:false
 };
 return {
  ok:financial&&sourceMissing.length===0,intakeNumber,
  dPreflight,sourceFields,taxBasis,
  sourceAccountingIssues:p.extractionIssues??[],
  sourceRiskEvidenceKeys:Object.keys(p.sourceEvidence??{}),
  sourceIdEvidenceKeys:Object.keys(p.baselineFieldEvidence??{}),
  blockingRequirements:[...new Set(holds)],
  noBookingCalls:true,autoBookAllowed:false,
  canonicalFinalizerAuthorized:false
 };
}
