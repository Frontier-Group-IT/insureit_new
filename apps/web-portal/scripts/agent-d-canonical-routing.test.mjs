import test from "node:test";
import assert from "node:assert/strict";
import { AGENT_D_CASES,evaluateAgentDCanonicalRoute as evaluate } from "../lib/agent-d-canonical-routing.mjs";

const base = {
 intakeNumber:"PIR-261202-D95E82",businessLine:"Motor",verifiedProduct:"sompo_private_car",
 sourceCertified:true,currentPdfSha256:"a".repeat(64),currentDocumentMatched:true,
 extractionFingerprintMatched:true,actorAuthorized:true,partnerRmAuthorized:true,
 customerIdentityVerified:true,customerConflict:false,policyDuplicateAbsent:true,ledgerUnclaimed:true,
 issuanceDate:"2026-12-01",startDate:"2026-12-02",endDate:"2027-12-01",
 datesSourceVerified:true,money:{netPaise:10000,taxPaise:1800,grossPaise:11800,sourceReconciled:true,taxBasisVerified:true},
 evidencePreserved:true,insurerMasterVerified:true,productMasterVerified:true,
 vehicleIdentityVerified:true,vehicleOwnerConflict:false,registrationOrChassisVerified:true,
 motorProductClassVerified:true,cpaSourceVerified:true,coveragePeriodsVerified:true
};
test("only assigned cases are eligible for routing",()=>{
 assert.equal(Object.keys(AGENT_D_CASES).length,9);
 assert.equal(evaluate({...base,intakeNumber:"PIR-OTHER"}).reason,"unassigned_intake");
 assert.equal(evaluate({...base,intakeNumber:"PIR-261202-26A988"}).reason,"marine_manual_review_only");
});
test("verified Motor preflight suggests ONLY existing canonical Motor route",()=>{
 const r=evaluate(base);assert.equal(r.ok,true);
 assert.equal(r.route,"existing_motor_canonical_finalizer");
 assert.equal(r.reason,"preflight_only_no_booking");
});
test("negative source/identity/duplicates/ownership/money/date checks fail closed",()=>{
 for(const patch of [
  {currentPdfSha256:"bad"},{currentDocumentMatched:false},{sourceCertified:false},
  {extractionFingerprintMatched:false},{actorAuthorized:false},{partnerRmAuthorized:false},
  {customerIdentityVerified:false},{customerConflict:true},{policyDuplicateAbsent:false},
  {ledgerUnclaimed:false},{vehicleOwnerConflict:true},{registrationOrChassisVerified:false},
  {motorProductClassVerified:false},{cpaSourceVerified:false},{coveragePeriodsVerified:false},
  {money:{...base.money, grossPaise:11799}},
  {money:{...base.money, taxBasisVerified:false}},
  {issuanceDate:"2026-02-30"},{endDate:"2026-01-01"},
  {evidencePreserved:false},{insurerMasterVerified:false},{productMasterVerified:false}
 ])assert.equal(evaluate({...base,...patch}).ok,false,JSON.stringify(patch));
});
test("other Motor products require correct dispatch classification",()=>{
 for(const [intakeNumber,rule] of Object.entries(AGENT_D_CASES)){
  if(rule.line!=="Motor")continue;
  assert.equal(evaluate({...base,intakeNumber,verifiedProduct:rule.product}).ok,true,intakeNumber);
  assert.equal(evaluate({...base,intakeNumber,verifiedProduct:"wrong"}).ok,false);
 }
});
test("both Non Motor candidates require a NEW atomic transaction, not manual writer",()=>{
 for(const [intakeNumber,product] of [["PIR-261202-41FF80","iffco_cpm"],["PIR-261202-9A7F7D","iffco_flexi"]]){
  const x={...base,intakeNumber,businessLine:"Non Motor",verifiedProduct:product,
    riskAndCoverageVerified:true,nonMotorIdentityVerified:true};
  assert.deepEqual(evaluate(x),{ok:false,route:"proposed_atomic_non_motor_adapter",reason:"atomic_non_motor_finalizer_not_implemented"});
  assert.equal(evaluate({...x,riskAndCoverageVerified:false}).reason,"non_motor_risk_or_identity_unresolved");
 }
});
