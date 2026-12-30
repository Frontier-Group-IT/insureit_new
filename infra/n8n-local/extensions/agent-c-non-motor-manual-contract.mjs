/**
 * Agent C: source-exact comparison to the existing MANUAL Non-Motor creator.
 * Produces a non-bookable, partially resolved proposal only. Missing private
 * foreign keys, contact, authorized intermediaries and actor remain null.
 * Does NOT invoke createNonMotorPolicyForVerifiedActor or change the database.
 */
import {parseAgentCCanonicalSourcePages} from "./agent-c-five-layout-native-source.mjs";
const APPROVED_SOURCE_FAMILIES=new Map([
 ["PIR-261202-41FF80","iffco_cpm"],
 ["PIR-261202-9A7F7D","iffco_flexi"],
 ["PIR-261202-26A988","iffco_marine"]
]);
const money=n=>Number.isSafeInteger(n)?(n/100).toFixed(2):null;
const string=v=>typeof v==="string"&&v.trim()?v.trim():null;
const nullableString=v=>v===null||v===undefined?null:String(v);
export function mapAgentCNonMotorManualContract(intakeNumber,pages){
 const expected=APPROVED_SOURCE_FAMILIES.get(intakeNumber);
 if(!expected)return {ok:false,reason:"not_agent_c_non_motor_intake",autoBookAllowed:false};
 if(!Array.isArray(pages)||!pages.length||pages.some(x=>typeof x!=="string"||!x.length))
  return {ok:false,reason:"individual_pdf_pages_missing",autoBookAllowed:false};
 const x=parseAgentCCanonicalSourcePages(pages);
 if(!x.ok||x.layout!==expected||x.businessLine!=="non_motor")
  return {ok:false,reason:"non_motor_pdf_source_mismatch",autoBookAllowed:false};
 const marine=expected==="iffco_marine",f=x.fields??{},r=x.sourceRisk??{},p=x.premium??{};
 const risk=expected==="iffco_cpm"?{
  riskTitle:string(r.equipmentModel)??string(r.machineType),
  riskLocation:string(f.riskLocation),
  natureOfBusiness:"Contractors Plant & Machinery",
  equipmentSerial:string(f.equipmentSerial),
  equipmentEngineNumber:string(r.equipmentEngineNumber),
  equipmentModel:string(r.equipmentModel),
  equipmentManufacturingYear:string(r.equipmentYear),
  equipmentFinancier:string(r.financier),
  coverLimitBasic:money(r.basicCoverLimitPaise),
  coverLimitSTFI:money(r.stfiCoverLimitPaise),
  coverLimitEarthquake:money(r.earthquakeCoverLimitPaise),
  coverLimitFloater:money(r.floaterCoverLimitPaise),
  coverLimitThirdPartyLiability:money(r.thirdPartyLiabilityLimitPaise),
  coverLimitOwnerSurrounding:money(r.ownerSurroundingPropertyLimitPaise),
  coverLimitDebrisRemoval:money(r.debrisRemovalLimitPaise)
 }:expected==="iffco_flexi"?{
  riskTitle:string(r.propertyCategory),
  riskLocation:string(f.riskLocation),
  occupancyType:string(f.occupancy),
  premises:string(r.riskPremises),
  propertyItemSumInsured:money(r.propertyItemSumInsuredPaise),
  coverFire:string(r.fireCover),coverEarthquake:string(r.earthquakeCover),
  coverTerrorism:string(r.terrorismCover),
  coverStormFlood:string(r.stormFloodCover),
  selectedAddOns:string(r.addOnSelection)
 }:{
  riskTitle:string(r.insuredCargoDescription),
  transitFrom:string(f.voyageFrom),transitTo:string(f.voyageTo),
  transitMode:string(f.transitMode),
  cargoInvoice:string(r.invoiceNumber),cargoInvoiceDate:string(r.invoiceDate),
  cargoVehicle:string(r.dispatchVehicleRegistration),
  eventExpiry:"end_of_voyage"
 };
 const payload={
  sourceIntakeId:null,dateApprovalId:null,
  source:{issuanceDate:string(f.issuanceDate),intermediaryType:null,
   intermediaryCode:null,leadSource:null,rmName:null},
  customerId:null,
  customer:{customerType:null,insuredName:string(f.insuredName),
   contactName:null,phone:null,email:null,address:string(r.insuredAddressFragment)},
  policy:{
   policyNumber:string(f.policyNumber),insurerId:null,
   productName:string(f.product),category:null,status:null,
   startDate:string(f.startDate),endDate:marine?null:string(f.endDate),
   sumInsured:money(f.sumInsuredPaise),odPremium:"0.00",tpPremium:"0.00",
   netPremium:money(p.netPaise),gstAmount:money(p.taxPaise),
   grossPremium:money(p.grossPaise),
   deductible:string(r.excess)
  },
  risk,additional:{
   sourceNotes:"Agent C original-PDF candidate; manual creator is NOT auto-booking authorization",
   roundingAdjustment:money(p.roundingPaise),
   includedStampDuty:money(p.stampPaise)
  }
 };
 const required=[
  "sourceIntakeId","source.intermediaryType","source.intermediaryCode",
  "source.leadSource","source.rmName","customer.customerType",
  "customer.phone","policy.insurerId","policy.category",
  "policy.status"
 ];
 const missing=required.filter(key=>{
  const value=key.split(".").reduce((obj,k)=>obj?.[k],payload);
  return value===null||value===undefined||value==="";
 });
 const accounting={
  printedNetPaise:p.netPaise??null,printedTaxPaise:p.taxPaise??null,
  printedStampPaise:p.stampPaise??null,
  payableRoundingPaise:p.roundingPaise??null,
  printedGrossPaise:p.grossPaise??null,
  equationVerified:[p.netPaise,p.taxPaise,p.stampPaise,p.roundingPaise,p.grossPaise]
   .every(Number.isSafeInteger)&&
   p.netPaise+p.taxPaise+p.stampPaise+p.roundingPaise===p.grossPaise
 };
 const blockers=[
  ...missing.map(k=>"authorized_required_field_missing:"+k),
  "manual_creator_requires_in_review_assigned_reviewer",
  "separate_unattended_non_motor_booking_transaction_not_implemented",
  "current_original_signed_pdf_identity_not_attested",
  ...(p.roundingPaise!==0?["payable_rounding_requires_canonical_accounting_rule"]:[]),
  ...(marine?["marine_event_expiry_manual_only","calendar_end_date_not_in_source"]:[])
 ];
 return {ok:true,layout:expected,manualCreatorPayloadPreview:payload,
  accounting,sourceRiskFieldsPresent:Object.keys(r).filter(k=>r[k]!==null),
  missingAuthorizedFields:missing,blockers,
  manualCreatorWouldPassWithoutAuthorization:false,
  autoBookAllowed:false,canonicalBookingTestAllowed:false};
}
