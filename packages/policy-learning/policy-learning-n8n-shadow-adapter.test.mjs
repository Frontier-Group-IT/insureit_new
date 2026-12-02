import {strict as assert} from "node:assert";
import {toLearningShadowInput,compareVerifiedN8nShadow} from "./policy-learning-n8n-shadow-adapter.mjs";
const source={
 parserId:"tata_aig_private_car_saod_n8n_native_pdf",
 queueState:"verified",sourceVerified:true,validationPassed:true,currentDocument:true,\n checksPassed:18,parserVersion:"certified-1",documentFingerprint:"a".repeat(64),
 fields:[{key:"insurer_name",value:"Tata AIG"},{key:"policy_product",value:"SAOD"},
         {key:"insured_name",value:"PRIVATE-PERSON-NOT-FOR-LOGGING"}],
 layoutMarkers:["own_damage_schedule"]
};
const registry={schemaVersion:1,revision:1,rules:[{
 id:"synthetic_saod",version:1,status:"approved",
 signals:[{field:"insurer",op:"equals",value:"Tata AIG"},
          {field:"product",op:"equals",value:"SAOD"},
          {field:"text",op:"contains",value:"OWN DAMAGE SCHEDULE"}],
 approval:{approvedBy:"regression-test",approvedOn:"2026-12-02",regressionCases:["valid_saod","wrong_provider"]}
}]};
const mapped=toLearningShadowInput(source);
assert.equal(mapped.status,"accepted");
assert.equal(JSON.stringify(mapped).includes("PRIVATE-PERSON"),false);
const outcome=compareVerifiedN8nShadow(source,registry);
assert.equal(outcome.match.status,"matched");
assert.equal(outcome.bookingAllowed,false);
assert.equal(outcome.writeAllowed,false);
assert.equal(JSON.stringify(outcome).includes("PRIVATE-PERSON"),false);
assert.equal(JSON.stringify(outcome).includes("Tata AIG"),false);
assert.equal(compareVerifiedN8nShadow({...source,sourceVerified:false},registry).comparisonStatus,"source_not_comparable");
assert.equal(toLearningShadowInput({...source,queueState:"exception"}).reason,"current_source_not_verified");
assert.equal(toLearningShadowInput({...source,parserId:"unknown_dangerous_parser"}).reason,"invalid_or_untrained_snapshot");
assert.equal(toLearningShadowInput({...source,layoutMarkers:["OWN DAMAGE SCHEDULE", "other arbitrary PDF text"]}).reason,"layout_markers_not_certified");
assert.equal(toLearningShadowInput({...source,fields:[...source.fields,{key:"insurer_name",value:"Other Provider"}]}).reason,"unverified_or_ambiguous_identity");
assert.equal(toLearningShadowInput({...source,layoutMarkers:[]}).reason,"layout_markers_not_certified");\nassert.equal(toLearningShadowInput({...source,checksPassed:17}).reason,"missing_verified_source_provenance");\nassert.equal(toLearningShadowInput({...source,documentFingerprint:"not-a-hash"}).reason,"missing_verified_source_provenance");\nassert.equal(toLearningShadowInput({...source,currentDocument:false}).reason,"missing_verified_source_provenance");
console.log("policy learning existing n8n adapter regressions: PASS");
