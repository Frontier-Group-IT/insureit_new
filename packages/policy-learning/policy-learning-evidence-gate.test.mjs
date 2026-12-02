import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {preflightNativeRulePromotion as preflight} from "./policy-learning-evidence-gate.mjs";
const hash=s=>createHash("sha256").update(s).digest("hex");
const candidate={
 id:"fictional_saod_family",version:1,status:"candidate",
 signals:[
  {field:"insurer",op:"equals",value:"Fictional General Insurance"},
  {field:"product",op:"equals",value:"SAOD"},
  {field:"text",op:"contains",value:"OWN DAMAGE SCHEDULE"}
 ]
};
const trainingCases=["positive_one","positive_two","negative_one"].map((caseId,i)=>({
  caseId,documentSha256:hash("private synthetic PDF "+i),
  kind:i===2?"negative":"positive",source:"current_pdf_verified",
  verifiedBy:"source_review_123",verifiedAt:"2026-12-02T07:00:00Z",cohort:"training"
}));
const regression={
 passed:true,crossInsurerPassed:true,canonicalFieldConsistencyPassed:true,
 premiumReconciliationPassed:true,issueDateRulesPassed:true,
 identityGuardsPassed:true,blindHoldoutSealed:true,
 passedCaseIds:trainingCases.map(c=>c.caseId)
};
const valid={candidate,trainingCases,regression,requestedBy:"author_1234",reviewerId:"reviewer_5678"};
const ok=preflight(valid);
assert.equal(ok.eligibleForHumanReview,true);
assert.equal(ok.approved,false);
assert.equal(ok.autoPromote,false);
assert.equal(ok.bookingAllowed,false);
assert.equal(ok.distinctPdfCount,3);
assert.equal(JSON.stringify(ok).includes(trainingCases[0].documentSha256),false);
assert.equal(JSON.stringify(ok).includes("Fictional General Insurance"),false);
const denied=(v,reason)=>assert.equal(preflight({...valid,...v}).reason,reason);
denied({reviewerId:valid.requestedBy},"independent_reviewer_required");
denied({candidate:{...candidate,status:"approved"}},"candidate_scope_or_signals_invalid");
denied({candidate:{...candidate,signals:[candidate.signals[0],candidate.signals[1],
  {field:"text",op:"contains",value:"POLICY 123456 CUSTOMER NAME"}]}},"candidate_scope_or_signals_invalid");
denied({trainingCases:[trainingCases[0],trainingCases[0],trainingCases[2]]},"duplicate_case_or_pdf_evidence");
denied({trainingCases:[trainingCases[0],trainingCases[1],{...trainingCases[2],documentSha256:trainingCases[1].documentSha256}]},"duplicate_case_or_pdf_evidence");
denied({trainingCases:[trainingCases[0],trainingCases[1]]},"unverified_or_unsafe_training_evidence");
denied({trainingCases:trainingCases.map(c=>({...c,kind:"positive"}))},"insufficient_independent_positive_negative_evidence");
denied({trainingCases:[trainingCases[0],trainingCases[1],{...trainingCases[2],cohort:"blind_holdout"}]},"unverified_or_unsafe_training_evidence");
denied({trainingCases:[trainingCases[0],trainingCases[1],{...trainingCases[2],policyNumber:"PRIVATE-POLICY"}]},"unverified_or_unsafe_training_evidence");
denied({regression:{...regression,blindHoldoutSealed:false}},"regression_or_holdout_gate_incomplete");
denied({regression:{...regression,premiumReconciliationPassed:false}},"regression_or_holdout_gate_incomplete");
denied({regression:{...regression,passedCaseIds:["positive_one","positive_two"]}},"regression_or_holdout_gate_incomplete");
console.log("native-PDF learning reviewer evidence preflight: PASS");
