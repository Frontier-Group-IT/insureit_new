/**
 * Agent C-only web-shaped candidate bridge for independent Agent A review.
 * NOT registered in production dispatcher. No external I/O or policy booking.
 * Existing ICICI/Tata/Non-Tata validators are intentionally unmodified.
 */
import {parseAgentCCanonicalSourcePages} from "./agent-c-five-layout-native-source.mjs";
import {assessAgentCParsedOriginal} from "./agent-c-source-candidate.mjs";

const ROUTES=Object.freeze({
 "PIR-261202-41FF80":Object.freeze({layout:"iffco_cpm",line:"non_motor",product:"engineering_cpm"}),
 "PIR-261202-9A7F7D":Object.freeze({layout:"iffco_flexi",line:"non_motor",product:"property_flexi"}),
 "PIR-261202-26A988":Object.freeze({layout:"iffco_marine",line:"non_motor",product:"marine_specific_voyage"}),
 "PIR-261202-D95E82":Object.freeze({layout:"sompo_car",line:"motor",product:"private_car_package"}),
 "PIR-261202-C18AE5":Object.freeze({layout:"oriental_class_d",line:"motor",product:"misc_class_d_package"})
});
const money=n=>Number.isSafeInteger(n)?(n/100).toFixed(2):null;
const text=v=>typeof v==="string"&&v.trim()?v.trim():null;
const upper=v=>text(v)?.toUpperCase()??null;
const field=(key,value,proof)=>{
 if(value===null||value===undefined||value==="")return null;
 const p=proof??null;
 return {key,label:key.replaceAll("_"," "),value:String(value),
  confidence:null,page:Number.isInteger(p?.page)?p.page:null,
  evidence:typeof p?.label==="string"?p.label.slice(0,120):"Source text; page-specific label not proven"};
};
const safeFail=(reason,layout=null)=>({
 ok:false,parserId:layout===null?null:"agent_c_"+layout,
 reviewRequired:true,autoFinalizeAllowed:false,
 autoBookAllowed:false,bookingAllowed:false,reason
});
/** Source-attestation input must originate with trusted server-side verifier. */
export function buildAgentCWebReviewCandidate(intakeNumber,pages,sourceAttestation={}){
 const rule=ROUTES[intakeNumber];
 if(!rule)return safeFail("not_agent_c_intake");
 if(!Array.isArray(pages)||!pages.length||pages.some(p=>typeof p!=="string"||!p.length))
  return safeFail("original_pdf_pages_missing",rule.layout);
 const parsed=parseAgentCCanonicalSourcePages(pages);
 if(!parsed.ok||parsed.layout!==rule.layout||parsed.businessLine!==rule.line)
  return safeFail("source_parser_or_product_mismatch",parsed.layout??null);
 const admission=assessAgentCParsedOriginal(intakeNumber,{
  ...sourceAttestation,pages,businessLine:parsed.businessLine
 });
 const f=parsed.fields,r=parsed.sourceRisk??{},b=parsed.baselineFieldEvidence??{};
 const fields=[];
 const add=(key,value,evidence)=>{const v=field(key,value,evidence);if(v)fields.push(v);};
 const base=(key)=>b[key]??parsed.sourceEvidence?.[key]??null;
 add("policy_number",text(f.policyNumber),base("policyNumber"));
 add("insurer_name",text(f.insurer),base("insurer"));
 add("policy_product",text(f.product),base("product"));
 add("insured_name",text(f.insuredName),base("insuredName"));
 add("policy_issuance_date",text(f.issuanceDate),base("issuanceDate"));
 add("policy_start_date",text(f.startDate),base("startDate"));
 if(rule.layout!=="iffco_marine")add("policy_end_date",text(f.endDate),base("endDate"));
 if(rule.line==="motor"){
  add("vehicle_registration_status",text(f.registration)?"registered":null,base("registration"));
  add("vehicle_registration_number",upper(f.registration),base("registration"));
  add("vehicle_chassis_number",upper(f.chassisNumber),base("chassisNumber"));
  add("vehicle_engine_number",upper(f.engineNumber),base("engineNumber"));
  add("vehicle_make",upper(r.make??r.manufacturer),parsed.sourceEvidence?.make??parsed.sourceEvidence?.manufacturer);
  add("vehicle_model",upper(r.model??r.vehicleModel),parsed.sourceEvidence?.model??parsed.sourceEvidence?.vehicleModel);
  add("vehicle_fuel_type",upper(r.fuel),parsed.sourceEvidence?.fuel);
  add("vehicle_manufacturing_year",text(r.manufactureYear),parsed.sourceEvidence?.manufactureYear);
  add("vehicle_capacity",text(r.engineDisplacementCc),parsed.sourceEvidence?.engineDisplacementCc);
  add("vehicle_rto_name",text(r.rtoLocation??r.registrationLocation),
    parsed.sourceEvidence?.rtoLocation??parsed.sourceEvidence?.registrationLocation);
  if(rule.layout==="sompo_car")add("vehicle_class","Private Car",null);
  add("idv",money(f.idvPaise),base("idvPaise"));
  add("od_premium",money(parsed.motor?.odPaise),null);
  add("tp_premium",money(parsed.motor?.tpPaise),null);
  add("cpa_premium",money(parsed.motor?.cpaPaise),null);
 }
 // Product-typed review risk. Pure source attributes, not approved master IDs.
 const riskTyped=rule.layout==="iffco_cpm"?{
  type:"engineering_cpm",equipment:{
   serial:text(f.equipmentSerial),engine:text(r.equipmentEngineNumber),
   machineType:text(r.machineType),model:text(r.equipmentModel),
   manufacturingYear:text(r.equipmentYear),
   condition:text(r.machineCondition),financier:text(r.financier)
  },
  riskLocation:text(f.riskLocation),projectLocation:text(r.projectLocation),
  coverageLimitPaise:{
   basic:r.basicCoverLimitPaise??null,stfi:r.stfiCoverLimitPaise??null,
   earthquake:r.earthquakeCoverLimitPaise??null,floater:r.floaterCoverLimitPaise??null,
   thirdPartyLiability:r.thirdPartyLiabilityLimitPaise??null,
   ownerSurrounding:r.ownerSurroundingPropertyLimitPaise??null,
   debrisRemoval:r.debrisRemovalLimitPaise??null
  },exclusions:text(r.excludedActivities)
 }:rule.layout==="iffco_flexi"?{
  type:"property_flexi",premises:text(r.riskPremises),
  location:text(f.riskLocation),occupancy:text(f.occupancy),
  propertyCategory:text(r.propertyCategory),
  itemSumInsuredPaise:r.propertyItemSumInsuredPaise??null,
  printedCoverages:{
   fire:text(r.fireCover),earthquake:text(r.earthquakeCover),
   terrorism:text(r.terrorismCover),stormFlood:text(r.stormFloodCover)
  },
  selectedAddOns:text(r.addOnSelection),
  basePremiumPaise:r.basePremiumPaise??null,
  addOnPremiumPaise:r.addOnPremiumPaise??null
 }:rule.layout==="iffco_marine"?{
  type:"marine_specific_voyage",expiry:{kind:"voyage_event",endDate:null},
  origin:text(f.voyageFrom),destination:text(f.voyageTo),
  transit:text(f.transitMode),invoiceNumber:text(r.invoiceNumber),
  invoiceDate:text(r.invoiceDate),cargo:text(r.insuredCargoDescription),
  goodsCount:text(r.cargoQuantity),freightVehicle:text(r.dispatchVehicleRegistration),
  packaging:text(r.packaging),coverTerms:text(r.coverTerms),
  valuationBasis:text(r.valuationBasis),excess:text(r.excess),
  printedCargoValuePaise:r.cargoDescriptionConsignmentValuePaise??null,
  bookedByAuto:false
 }:null;
 const included=new Set(fields.map(x=>x.key));
 const required=["policy_number","insurer_name","policy_product","insured_name",
  "policy_issuance_date","policy_start_date"];
 if(rule.layout!=="iffco_marine")required.push("policy_end_date");
 if(rule.line==="motor")required.push("vehicle_registration_number",
  "vehicle_chassis_number","vehicle_engine_number","vehicle_make","vehicle_model",
  "vehicle_fuel_type","vehicle_manufacturing_year","vehicle_capacity",
  "idv","od_premium","tp_premium","cpa_premium");
 const missing=required.filter(key=>!included.has(key));
 const reviewHolds=[
  ...missing.map(key=>"source_web_field_missing:"+key),
  ...(parsed.extractionIssues??[]),
  ...(rule.layout==="iffco_marine"?["marine_manual_review_event_expiry"]:[]),
  ...(rule.layout==="sompo_car"?["sompo_tax_heads_not_printed"]:[]),
  ...(rule.layout==="oriental_class_d"?["oriental_class_d_master_unresolved"]:[]),
  ...(rule.line==="motor"?["separate_tp_start_end_not_independently_proven"]:[]),
  ...(!admission.eligible?["current_pdf_source_attestation_unverified"]:[]),
  "canonical_customer_partner_product_and_booking_authorization_missing"
 ];
 return {
  contractVersion:"agent-c-web-review-v1",parserId:"agent_c_"+rule.layout,
  productRoute:{...rule},intakeNumber,ok:parsed.ok,fields,
  nativeRisk:parsed.canonicalReviewDraft?.nonMotor??null,
  productRisk:riskTyped,
  motorRisk:parsed.canonicalReviewDraft?.motor??null,
  policyTerm:parsed.canonicalReviewDraft?.policy?.expiry??null,
  premium:{
   net:money(parsed.premium.netPaise),tax:money(parsed.premium.taxPaise),
   stamp:money(parsed.premium.stampPaise),rounding:money(parsed.premium.roundingPaise),
   gross:money(parsed.premium.grossPaise),taxHeads:parsed.sourceTaxHeads??null
  },
  sourceEvidenceFieldCount:Object.keys(parsed.sourceEvidence??{}).length+
   Object.keys(parsed.baselineFieldEvidence??{}).length,
  sourceReady:admission.eligible===true,
  sourceAdmissionReason:admission.reason??null,missingWebFields:missing,
  reviewHolds:[...new Set(reviewHolds)],
  reviewRequired:true,autoFinalizeAllowed:false,autoBookAllowed:false,
  bookingAllowed:false,canonicalAutoBookingTestAllowed:false
 };
}
