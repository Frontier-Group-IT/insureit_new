import { strict as assert } from "node:assert";
import { normalizeEvidence, matchApprovedRule, makeCandidate } from "./policy-learning-registry.mjs";
const tata = { id:"tata_aig_saod_v1",version:1,status:"approved",signals:[
 {field:"insurer",op:"equals",value:"Tata AIG"},
 {field:"product",op:"equals",value:"SAOD"},
 {field:"text",op:"contains",value:"OWN DAMAGE"}
]};
const oriental = { id:"oriental_class_d_v1",version:1,status:"candidate",signals:[
 {field:"insurer",op:"equals",value:"Oriental"},
 {field:"product",op:"equals",value:"Misc Class D Package"},
 {field:"text",op:"contains",value:"CLASS D"}
]};
assert.equal(normalizeEvidence("  tata   aig  "),"TATA AIG");
assert.deepEqual(matchApprovedRule({insurer:"TATA AIG",product:"SAOD",text:"PRIVATE CAR OWN DAMAGE"},[tata,oriental]),{status:"matched",ruleId:"tata_aig_saod_v1",version:1});
assert.equal(matchApprovedRule({insurer:"Oriental",product:"Misc Class D Package",text:"CLASS D"},[tata,oriental]).reason,"no_approved_layout");
assert.equal(matchApprovedRule({insurer:"Tata AIG",product:"SAOD",text:"OWN DAMAGE"},[tata,{...tata,id:"tata_aig_saod_v2"}]).reason,"ambiguous_approved_layout");
assert.equal(matchApprovedRule({insurer:"Different Insurer",product:"SAOD",text:"OWN DAMAGE"},[tata]).reason,"no_approved_layout");
assert.equal(matchApprovedRule({insurer:"Tata AIG",product:"SAOD",text:"OWN DAMAGE"},[{...tata,status:"retired"}]).reason,"no_approved_layout");
assert.equal(makeCandidate({id:"oriental_misc_d_candidate",insurer:"Oriental",product:"Misc Class D Package",textMarker:"CLASS D",sourceCaseId:"PIR-261202-C18AE5"}).status,"candidate");
assert.throws(()=>makeCandidate({id:"bad",insurer:"Oriental",product:"Misc",textMarker:"",sourceCaseId:"x"}));
console.log("policy learning registry phase-1 regression: PASS");
