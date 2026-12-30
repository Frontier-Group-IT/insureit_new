/**
 * Agent D: inert, fail-closed canonical routing contract.
 * This module NEVER claims an intake, invokes a booking finalizer, or writes to a DB.
 * Its caller must independently obtain every attestation from trusted server-side
 * evidence (not OCR output or browser input). Agent E can reuse evaluate() offline.
 */
export const AGENT_D_CASES = Object.freeze({
  "PIR-261202-EF9191": { line:"Motor", product:"uiic_motor" },
  "PIR-261202-0801B5": { line:"Motor", product:"uiic_motor" },
  "PIR-261202-BC71C0": { line:"Motor", product:"uiic_motor" },
  "PIR-261202-A76C08": { line:"Motor", product:"uiic_motor" },
  "PIR-261202-D95E82": { line:"Motor", product:"sompo_private_car" },
  "PIR-261202-C18AE5": { line:"Motor", product:"oriental_class_d" },
  "PIR-261202-41FF80": { line:"Non Motor", product:"iffco_cpm" },
  "PIR-261202-9A7F7D": { line:"Non Motor", product:"iffco_flexi" },
  "PIR-261202-26A988": { line:"Manual Review", product:"iffco_marine" },
});
const sha256 = v => typeof v==="string" && /^[a-f0-9]{64}$/i.test(v);
const positive = v => Number.isSafeInteger(v) && v >= 0;
const validISO = value => {
  if(typeof value!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(value+"T00:00:00Z");
  return !Number.isNaN(+date) && date.toISOString().slice(0,10)===value;
};
/**
 * A preflight decision, NOT booking authorization. Every boolean must be
 * produced by protected server-side checks against the current PDF, draft,
 * masters and database; never pass browser assertions as attestations.
 *
 * @param {object} x
 * @returns {{ok:boolean,route:string|null,reason:string}}
 */
export function evaluateAgentDCanonicalRoute(x){
  const rule=AGENT_D_CASES[x?.intakeNumber];
  if(!rule)return {ok:false,route:null,reason:"unassigned_intake"};
  if(rule.line==="Manual Review")return {ok:false,route:null,reason:"marine_manual_review_only"};
  if(x.businessLine!==rule.line || x.verifiedProduct!==rule.product)
    return {ok:false,route:null,reason:"source_product_mismatch"};
  if(x.sourceCertified!==true || !sha256(x.currentPdfSha256) ||
     x.currentDocumentMatched!==true || x.extractionFingerprintMatched!==true)
    return {ok:false,route:null,reason:"current_source_not_certified"};
  if(x.actorAuthorized!==true || x.partnerRmAuthorized!==true ||
     x.customerIdentityVerified!==true || x.customerConflict===true ||
     x.policyDuplicateAbsent!==true || x.ledgerUnclaimed!==true)
    return {ok:false,route:null,reason:"identity_authorization_or_duplicate_unresolved"};
  if(!validISO(x.issuanceDate)||!validISO(x.startDate)||!validISO(x.endDate)||
     x.startDate>x.endDate||x.datesSourceVerified!==true)
    return {ok:false,route:null,reason:"date_source_unresolved"};
  const m=x.money;
  if(!m||![m.netPaise,m.taxPaise,m.grossPaise].every(positive)||
     m.netPaise+m.taxPaise!==m.grossPaise||m.sourceReconciled!==true||
     m.taxBasisVerified!==true)
    return {ok:false,route:null,reason:"source_money_unresolved"};
  if(x.evidencePreserved!==true || x.insurerMasterVerified!==true ||
     x.productMasterVerified!==true)
    return {ok:false,route:null,reason:"master_or_evidence_unresolved"};
  if(rule.line==="Motor"){
    if(x.vehicleIdentityVerified!==true || x.vehicleOwnerConflict===true ||
       x.registrationOrChassisVerified!==true || x.motorProductClassVerified!==true ||
       x.cpaSourceVerified!==true || x.coveragePeriodsVerified!==true)
      return {ok:false,route:null,reason:"motor_ownership_product_or_coverage_unresolved"};
    return {ok:true,route:"existing_motor_canonical_finalizer",reason:"preflight_only_no_booking"};
  }
  // Existing Non-Motor manual engine writes multiple tables with compensating
  // deletes; it is NOT a single ACID booking operation. Do not call it from an
  // unattended worker, even after all source checks pass.
  if(x.riskAndCoverageVerified!==true || x.nonMotorIdentityVerified!==true)
    return {ok:false,route:null,reason:"non_motor_risk_or_identity_unresolved"};
  return {ok:false,route:"proposed_atomic_non_motor_adapter",reason:"atomic_non_motor_finalizer_not_implemented"};
}
