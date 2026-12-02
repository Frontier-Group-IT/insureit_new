import {strict as assert} from "node:assert";
import {classifyLearningException} from "./policy-learning-failure-stage.mjs";
const cases=[
 [{queueState:"verified",checksPassed:18,bookingFailureCode:"canonical_booking_review",recoveryFailureCode:"extraction_review"},"canonical_booking","diagnose_booking_preflight"],
 [{queueState:"exception",checksPassed:0,lastErrorCode:"n8n_review_required"},"extraction_review","trace_document_validation"],
 [{queueState:"exception",checksPassed:0,lastErrorCode:"held_source_or_identity_unverified"},"source_identity","investigate_source_evidence"],
 [{queueState:"unsupported",checksPassed:0,lastErrorCode:"n8n_layout_untrained_oriental_misc_class_d_package"},"layout_support","propose_parser_candidate"],
 [{queueState:"verified",checksPassed:18},"extraction_complete","await_independent_booking_preflight"]
];
for(const [input,stage,action] of cases) {
 const result=classifyLearningException(input);
 assert.equal(result.stage,stage);
 assert.equal(result.action,action);
 assert.equal(result.autoRetry,false);
 assert.equal(JSON.stringify(result).includes("policy_number"),false);
}
assert.equal(classifyLearningException({queueState:"exception",lastErrorCode:"customer has private details"}).safeCode,"extraction_exception");
assert.equal(classifyLearningException(null).autoRetry,false);
console.log("policy learning stage taxonomy regressions: PASS");
