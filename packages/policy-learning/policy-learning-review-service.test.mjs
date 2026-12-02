import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {makeNativeReviewService} from "./policy-learning-review-service.mjs";

const reviewer="11111111-1111-4111-8111-111111111111";
const author="22222222-2222-4222-8222-222222222222";
const ruleVersionId="33333333-3333-4333-8333-333333333333";
const hash=s=>createHash("sha256").update(s).digest("hex");
const contentSha256=hash("rule candidate 1");
const candidate={id:"fictional_saod_layout",version:1,status:"candidate",signals:[
  {field:"insurer",op:"equals",value:"Fictional General Insurance"},
  {field:"product",op:"equals",value:"SAOD"},
  {field:"text",op:"contains",value:"OWN DAMAGE SCHEDULE"}
]};
const cases=[0,1,2].map((i)=>({
 caseId:"verified_case_"+i,documentSha256:hash("independent fixture "+i),
 kind:i===2?"negative":"positive",source:"current_pdf_verified",
 verifiedBy:"source_verifier_123",verifiedAt:"2026-12-02T08:30:00Z",
 cohort:"training"
}));
const regression={
 passed:true,crossInsurerPassed:true,canonicalFieldConsistencyPassed:true,
 premiumReconciliationPassed:true,issueDateRulesPassed:true,
 identityGuardsPassed:true,blindHoldoutSealed:true,
 passedCaseIds:cases.map(x=>x.caseId)
};
const snapshot={ruleVersionId,contentSha256,proposedBy:author,candidate,
 trainingCases:cases,regression,regressionRunId:"44444444-4444-4444-8444-444444444444"};
const request={ruleVersionId,expectedContentSha256:contentSha256,reasonCode:"verified_fixtures"};
let commits=[];
let actor={id:reviewer,canApproveNativeLearning:true,active:true};
let source=snapshot;
let committed={status:"approved",activationPerformed:false};
const build=()=>makeNativeReviewService({
 identity:{resolveActor:async () => actor},
 repository:{
   loadReviewSnapshot:async ()=>source,
   commitReviewedApproval:async args=>{commits.push(args);return committed;}
 }
});
let res=await build().requestApproval({session:{},request});
assert.equal(res.approved,true);
assert.equal(res.activated,false);
assert.equal(res.bookingAllowed,false);
assert.equal(commits.length,1);
assert.equal(commits[0].reviewerId,reviewer);
assert.equal(commits[0].requireAtomicRevalidation,true);
assert.equal(commits[0].activate,false);
assert.equal(JSON.stringify(commits[0]).includes("independent fixture"),false);
const deny=async (change,reason)=>{
 commits=[];
 const out=await build().requestApproval({session:{},request:change??request});
 assert.equal(out.approved,false);
 assert.equal(out.reason,reason);
 assert.equal(commits.length,0);
};
await deny({...request,reviewerId:author},"invalid_or_untrusted_review_request");
await deny({...request,trainingCases:cases},"invalid_or_untrusted_review_request");
await deny({...request,approved:true},"invalid_or_untrusted_review_request");
await deny({...request,expectedContentSha256:"a".repeat(64)},"rule_revision_or_evidence_mismatch");
actor={id:reviewer,canApproveNativeLearning:false,active:true};
await deny(null,"reviewer_not_authorized");
actor={id:author,canApproveNativeLearning:true,active:true};
await deny(null,"independent_reviewer_required");
actor={id:reviewer,canApproveNativeLearning:true,active:true};
source={...snapshot,trainingCases:[cases[0],cases[0],cases[2]]};
await deny(null,"duplicate_case_or_pdf_evidence");
source={...snapshot,regression:{...regression,premiumReconciliationPassed:false}};
await deny(null,"regression_or_holdout_gate_incomplete");
source={...snapshot,contentSha256:"b".repeat(64)};
await deny(null,"rule_revision_or_evidence_mismatch");
source=snapshot;
committed={status:"approved",activationPerformed:true};
commits=[];
const unsafe=await build().requestApproval({session:{},request});
assert.equal(unsafe.reason,"approval_transaction_not_confirmed");
assert.equal(unsafe.activated,false);
assert.equal(unsafe.approved,false);
assert.equal(commits.length,1);
assert.throws(()=>makeNativeReviewService({}),/trusted_server_dependencies_required/);
console.log("native learning trusted review orchestration contract: PASS");
