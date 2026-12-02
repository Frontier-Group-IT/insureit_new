import {strict as assert} from "node:assert";
import {spawnSync} from "node:child_process";
const script=new URL("./policy-learning-legacy-report.mjs",import.meta.url).pathname;
const sensitive="PRIVATE CUSTOMER POLICY 1234";
const input=[{
 truth_status:"verified",truth_source:"pdf_operator_verified",cohort_role:"training",
 truth_verified_at:"2026-12-01",truth_verified_by:"fixture-reviewer",
 insurer_name:"Fictional Insurance",policy_product:"Private Car Package",
 truth_fields:{insured_name:sensitive}
}];
const run=(payload)=>spawnSync(process.execPath,[script],{input:payload,encoding:"utf8"});
const good=run(JSON.stringify(input));
assert.equal(good.status,0,good.stderr);
const output=JSON.parse(good.stdout);
assert.equal(output.cohort.trainingReference,1);
assert.equal(output.nativePdfPromotion.eligible,false);
assert.equal(good.stdout.includes(sensitive),false);
const bad=run("{ bad JSON "+sensitive);
assert.equal(bad.status,1);
assert.equal(bad.stderr.trim(),"legacy_evidence_report_rejected");
assert.equal(bad.stderr.includes(sensitive),false);
console.log("legacy OCR metadata-only CLI privacy regression: PASS");
