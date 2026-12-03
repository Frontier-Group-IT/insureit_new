'use strict';
// Agent B candidate: source-heading classification only. Never produces policy fields.
// Install behind existing United India issuer gate only after coordinator review.
function classifyUnitedIndiaSource(input) {
  const text = String(input || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').toUpperCase();
  if (!text.includes('UNITED INDIA INSURANCE COMPANY LIMITED')) return {kind:'issuer_mismatch',verified:false};
  const beginning=text.slice(0,12000);
  const has=(re)=>re.test(beginning);
  // The first-page endorsement heading takes priority over attached historical schedules.
  if (has(/ENDORSEMENT SCHEDULE/) && has(/COMMERCIAL PACKAGE POLICY/))
    return {kind:'commercial_endorsement',verified:false,reason:'endorsement_requires_base_schedule_reconciliation'};
  if (has(/MOTORCYCLE\s*\/\s*SCOOTER\s*-?\s*LIABILITY ONLY/))
    return {kind:'two_wheeler_liability',verified:true,reason:'dedicated_source_parser_required'};
  if (has(/PRIVATE CAR\s*-?\s*1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER/))
    return {kind:'private_car_bundled',verified:true,reason:'dedicated_source_parser_required'};
  if (has(/PRIVATE CAR\s*-?\s*PACKAGE POLICY/))
    return {kind:'private_car_package',verified:true,reason:'existing_private_car_parser'};
  if (has(/GCV PUBLIC CARRIER OTHER THAN 3 WHEELER/))
    return {kind:'gcv_package',verified:true,reason:'existing_gcv_parser'};
  return {kind:'unknown',verified:false,reason:'source_product_not_classified'};
}
module.exports={classifyUnitedIndiaSource};
