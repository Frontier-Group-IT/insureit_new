'use strict';
// Candidate United India native-source routing for the EXISTING insurer gate.
// This code is allowed only in Agent B's inactive n8n workflow until coordinator release.
const {classifyUnitedIndiaSource}=require('./uiic-layout-guard.cjs');
const {inspectUiicProductSource}=require('./uiic-product-full-source-validator.cjs');
const {reviewOnlyUiicContract}=require('./uiic-review-only-integration-contract.cjs');
const sourceIDs=new Set(['united_india_two_wheeler_tp_native_pdf','united_india_private_car_bundled_native_pdf']);
function routeUiicOriginalPdf(raw,ids){
 const route=classifyUnitedIndiaSource(raw);
 if(!['two_wheeler_liability','private_car_bundled'].includes(route.kind))
  return {route:route.kind,intercepted:false,review_required:true,auto_finalize_allowed:false,booking_authorized:false,reason:'retain_existing_insurer_or_endorsement_route'};
 const inspected=inspectUiicProductSource(raw),response=reviewOnlyUiicContract(inspected,ids);
 const verified=inspected.source_checks_passed===true&&response.candidate_source_checks_passed===true
  &&sourceIDs.has(response.parser_id)
  &&((route.kind==='two_wheeler_liability'&&response.parser_id==='united_india_two_wheeler_tp_native_pdf')
    ||(route.kind==='private_car_bundled'&&response.parser_id==='united_india_private_car_bundled_native_pdf'))
  &&response.fields.length===23&&response.fields.some(f=>f.key==='cpa_premium'&&
    (route.kind==='two_wheeler_liability'?f.value==='0':Number(f.value)>0));
 return {route:route.kind,intercepted:true,
  ...response,ok:verified,validation_passed:verified,review_required:true,
  auto_finalize_allowed:false,booking_authorized:false,
  warnings:verified?[]:response.warnings,
  error_code:verified?undefined:'uiic_variant_native_source_not_verified'};
}
module.exports={routeUiicOriginalPdf};
