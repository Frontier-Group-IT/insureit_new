import {strict as assert} from "node:assert";
import {readFileSync} from "node:fs";
import {assertRule,matchApprovedRule} from "./policy-learning-registry.mjs";
const records=JSON.parse(readFileSync(new URL("./learning-backlog.json",import.meta.url),"utf8"));
assert.equal(records.schemaVersion,1);
assert.ok(records.candidates.length>0);
assert.ok(records.lessons.length>=3);
for(const candidate of records.candidates) {
 assert.equal(assertRule(candidate).status,"candidate");
 assert.equal(matchApprovedRule({insurer:"Oriental Insurance",product:"Misc Class D Package",text:"MISC CLASS D SCHEDULE"},[candidate]).status,"review");
 assert.equal(typeof candidate.reviewPlan,"string");
}
assert.equal(new Set(records.lessons.map(x=>x.id)).size,records.lessons.length);
assert.ok(records.lessons.every(x=>x.regressionNeeds.length>=2 && x.status!=="approved"));
console.log("policy learning backlog stays non-active: PASS");
