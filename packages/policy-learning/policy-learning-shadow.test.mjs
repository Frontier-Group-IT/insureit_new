import { strict as assert } from "node:assert";
import { validateRegistrySnapshot, evaluateShadow, summarizeShadowRuns } from "./policy-learning-shadow.mjs";

const approved = {
  id: "synthetic_saod_layout", version: 1, status: "approved",
  signals: [
    { field: "insurer", op: "equals", value: "Fictional Insurer" },
    { field: "product", op: "equals", value: "SAOD" },
    { field: "text", op: "contains", value: "OWN DAMAGE COVER" }
  ],
  approval: { approvedBy: "test-reviewer", approvedOn: "2026-12-02",
    regressionCases: ["positive_synthetic_saod", "negative_wrong_insurer"] }
};
const candidate = {
  id: "synthetic_oriental_candidate", version: 1, status: "candidate",
  signals: [
    {field:"insurer",op:"equals",value:"Oriental"},
    {field:"product",op:"equals",value:"Misc Class D Package"},
    {field:"text",op:"contains",value:"MISCELLANEOUS CLASS D"}
  ]
};
const registry={schemaVersion:1,revision:1,rules:[approved,candidate]};
assert.equal(validateRegistrySnapshot(registry).revision,1);
const ok=evaluateShadow({insurer:"Fictional Insurer",product:"SAOD",text:"PRIVATE CAR OWN DAMAGE COVER"},registry,{status:"verified",parserId:"synthetic_old"});
assert.equal(ok.match.status,"matched");
assert.equal(ok.bookingAllowed,false);
assert.equal(ok.writeAllowed,false);
assert.equal(ok.divergence,"none");
const hold=evaluateShadow({insurer:"Oriental",product:"Misc Class D Package",text:"MISCELLANEOUS CLASS D"},registry,{status:"review"});
assert.equal(hold.match.reason,"no_approved_layout");
const mismatch=evaluateShadow({insurer:"Fictional Insurer",product:"SAOD",text:"PRIVATE CAR OWN DAMAGE COVER"},registry,{status:"review"});
assert.equal(mismatch.divergence,"registry_matches_baseline_reviews");
assert.deepEqual(summarizeShadowRuns([ok,hold,mismatch]),{total:3,matched:2,review:1,divergent:1});
assert.throws(()=>validateRegistrySnapshot({...registry,rules:[approved,approved]}),/duplicate_rule_version/);
assert.throws(()=>validateRegistrySnapshot({...registry,rules:[{...approved,approval:undefined}]}),/approved_rule_missing_audit/);
assert.throws(()=>validateRegistrySnapshot({...registry,rules:[{...approved,signals:[{field:"insurer",op:"contains",value:"Fictional"},...approved.signals.slice(1)]}]}),/approved_rule_requires_exact_provider_product/);
assert.throws(()=>summarizeShadowRuns([{mode:"shadow_only",match:{status:"matched"},bookingAllowed:true,writeAllowed:false,divergence:"none"}]),/unsafe_shadow_output/);
console.log("policy learning shadow registry tests: PASS");
