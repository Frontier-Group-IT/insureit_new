import {strict as assert} from "node:assert";
import {summarizeLegacyOcrBenchmark,legacyNativeParserEligibility} from "./policy-learning-legacy-benchmark.mjs";
const row={
 truth_status:"verified",truth_source:"pdf_operator_verified",cohort_role:"training",
 truth_verified_at:"2026-11-20T09:00:00Z",truth_verified_by:"synthetic-reviewer",
 insurer_name:"Fictional Insurance",policy_product:"Private Car Package",
 truth_fields:{insured_name:"SECRET NAME",vehicle_chassis_number:"SECRET VIN"},
 baseline_proposal:{policy_number:"SECRET POLICY"}
};
const hold={...row,cohort_role:"blind_holdout",truth_source:"pdf_operator_verified_blind_holdout"};
const result=summarizeLegacyOcrBenchmark([row,hold,{...row,truth_status:"pending"},{...row,cohort_role:"unknown"}]);
assert.deepEqual(result.cohort,{received:4,verified:2,trainingReference:1,blindHoldout:1,rejected:2});
assert.equal(result.families[0].trainingReference,1);
assert.equal(result.families[0].blindHoldout,1);
assert.equal(result.allowedForNativeParserApproval,false);
assert.equal(result.forbiddenForAutomaticBooking,true);
assert.equal(legacyNativeParserEligibility(result).eligible,false);
assert.equal(JSON.stringify(result).includes("SECRET"),false);
assert.deepEqual(summarizeLegacyOcrBenchmark([hold]).cohort,{received:1,verified:1,trainingReference:0,blindHoldout:1,rejected:0});
assert.equal(summarizeLegacyOcrBenchmark([{...row,insurer_name:"98765432101234"}]).cohort.rejected,1);
assert.throws(()=>summarizeLegacyOcrBenchmark({}),/invalid_benchmark_rows/);
console.log("legacy OCR benchmark read-only evidence bridge: PASS");
