'use strict';
// Agent B coordinator preflight. This is a NON-BOOKING, NON-ADMISSION decision.
// Do not import this helper into production booking or shared CI until approved.
const {classifyUnitedIndiaSource}=require('./uiic-layout-guard.cjs');
const {inspectUiicProductSource}=require('./uiic-product-full-source-validator.cjs');
const {reviewOnlyUiicContract}=require('./uiic-review-only-integration-contract.cjs');
const PARSERS=Object.freeze({two_wheeler_liability:'united_india_two_wheeler_tp_native_pdf',private_car_bundled:'united_india_private_car_bundled_native_pdf'});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function assessUiicCoordinatorPreflight(text,ids){
 const route=classifyUnitedIndiaSource(text);
 const exact=Object.prototype.hasOwnProperty.call(PARSERS,route.kind);
 const result={route:route.kind,proposedParserId:exact?PARSERS[route.kind]:null,
  sourceValidated:false,contractValidated:false,bookingEligible:false,
  admissionApproved:false,manualReviewRequired:true,autoFinalizeAllowed:false,
  blockers:[],verifiedFieldCount:0};
 if(!exact){
  result.blockers.push('outside_agent_b_uiic_product_scope');
  return result;
 }
 if(!ids||['intake_id','document_id','request_id'].some(k=>!uuid.test(ids[k]||''))){
  result.blockers.push('request_identity_invalid');
  return result;
 }
 const source=inspectUiicProductSource(text);
 result.sourceValidated=source.source_checks_passed===true;
 if(!result.sourceValidated){
  result.blockers.push('printed_source_checks_failed');
  return result;
 }
 if((route.kind==='two_wheeler_liability'&&source.family!=='two_wheeler_liability_only')
   ||(route.kind==='private_car_bundled'&&source.family!=='private_car_bundled')){
  result.blockers.push('classifier_source_variant_conflict');
  return result;
 }
 const contract=reviewOnlyUiicContract(source,ids);
 result.contractValidated=contract.candidate_source_checks_passed===true
  &&contract.parser_id===result.proposedParserId
  &&contract.ok===false
  &&contract.validation_passed===false
  &&contract.review_required===true
  &&contract.auto_finalize_allowed===false
  &&contract.error_code==='agent_b_parser_admission_pending';
 result.verifiedFieldCount=contract.fields.length;
 if(!result.contractValidated){
  result.blockers.push('response_contract_mismatch');
  return result;
 }
 const fields=new Map(contract.fields.map(x=>[x.key,x.value]));
 if(fields.get('policy_product')!==(route.kind==='two_wheeler_liability'?'Third-Party Only':'Bundled'))
  result.blockers.push('product_category_mismatch');
 if(route.kind==='two_wheeler_liability'){
  // Explicit owner-driver declaration of CPA removal, CSI 0, and exact
  // TP-only invoice reconcile: do not infer zero without ALL three.
  if(fields.get('cpa_premium')!=='0'
    ||contract.premium_components.cpa!==0
    ||contract.premium_components.cpaSourceDisposition!=='removed_no_valid_driving_license'
    ||source.checks.tp_cpa_removed_per_source_and_zero_csi!==true)
   result.blockers.push('tp_cpa_removal_source_unverified');
  if(fields.get('idv')!=='0'||fields.get('od_premium')!=='0')
   result.blockers.push('tp_zero_idv_od_source_mismatch');
  if(fields.get('third_party_end_date')!==fields.get('policy_end_date'))
   result.blockers.push('tp_end_period_mismatch');
 }else{
  const premium=contract.premium_components;
  if(!(Number.isFinite(premium.cpa)&&premium.cpa>0))
   result.blockers.push('bundled_cpa_premium_unverified');
  if(fields.get('vehicle_registration_status')==='registration_pending')
   result.blockers.push('new_vehicle_registration_canonical_mapping_pending');
  if(fields.get('third_party_end_date')<=fields.get('policy_end_date'))
   result.blockers.push('three_year_liability_end_missing');
 }
 // These exact new IDs are not registered in the LIVE web/n8n contract.
 result.blockers.push('web_n8n_parser_admission_not_approved');
 result.blockers.push('canonical_booking_authorization_not_tested');
 return result;
}
module.exports={assessUiicCoordinatorPreflight};
