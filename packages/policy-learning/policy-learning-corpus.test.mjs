import {strict as assert} from "node:assert";
import {runLearningCorpus,checkRulePromotionGate} from "./policy-learning-corpus.mjs";
const rule = {
 id:"fictional_private_saod",version:1,status:"approved",
 signals:[
  {field:"insurer",op:"equals",value:"Fictional General Insurance"},
  {field:"product",op:"equals",value:"SAOD"},
  {field:"text",op:"contains",value:"OWN DAMAGE SCHEDULE"}
 ],
 approval:{approvedBy:"synthetic-test",approvedOn:"2026-12-02",regressionCases:["sample_one","sample_two"]}
};
const snapshot={schemaVersion:1,revision:1,rules:[rule]};
const corpus=[
 {id:"sample_one",kind:"positive",input:{insurer:"Fictional General Insurance",product:"SAOD",text:"OWN DAMAGE SCHEDULE TYPE A"},expected:{status:"matched",ruleId:rule.id,version:1}},
 {id:"sample_two",kind:"positive",input:{insurer:"FICTIONAL GENERAL INSURANCE",product:"SAOD",text:"HEADER OWN DAMAGE SCHEDULE TYPE B"},expected:{status:"matched",ruleId:rule.id,version:1}},
 {id:"different_insurer",kind:"negative",input:{insurer:"Other Insurance",product:"SAOD",text:"OWN DAMAGE SCHEDULE"},expected:{status:"review",reason:"no_approved_layout"}},
 {id:"wrong_product",kind:"negative",input:{insurer:"Fictional General Insurance",product:"PACKAGE",text:"OWN DAMAGE SCHEDULE"},expected:{status:"review",reason:"no_approved_layout"}},
 {id:"ambiguous_layout",kind:"ambiguity",input:{insurer:"Fictional General Insurance",product:"SAOD",text:"OWN DAMAGE SCHEDULE"},expected:{status:"review",reason:"ambiguous_approved_layout"}}
];
// An ambiguity test requires a second same-specificity approved rule.
const second={...rule,id:"fictional_saod_second"};
const ambiguousRegistry={...snapshot,rules:[rule,second]};
const normalRun=runLearningCorpus(snapshot,corpus.filter(c=>c.kind!=="ambiguity"));
assert.equal(normalRun.passed,true);
assert.equal(normalRun.count,4);
const ambiguityRun=runLearningCorpus(ambiguousRegistry,[corpus.at(-1)]);
assert.equal(ambiguityRun.passed,true);
const allRun=runLearningCorpus(ambiguousRegistry,corpus);
assert.equal(allRun.passed,false); // overlap correctly breaks previously matched positives
assert.equal(checkRulePromotionGate(ambiguousRegistry,corpus).eligibleForHumanReview,false);
assert.deepEqual(checkRulePromotionGate(snapshot,corpus.filter(c=>c.kind!=="ambiguity")),{eligibleForHumanReview:true,reason:"synthetic_corpus_passed"});\nassert.equal(checkRulePromotionGate(snapshot,corpus.filter(c=>c.id!=="sample_two")).reason,"insufficient_fixture_coverage");
assert.throws(()=>runLearningCorpus(snapshot,[]),/empty_corpus/);
assert.throws(()=>runLearningCorpus(snapshot,[corpus[0],corpus[0]]),/duplicate_case_id/);
assert.deepEqual(Object.keys(normalRun.results[0]).sort(),["actualReason","actualRuleId","actualStatus","actualVersion","id","passed"].sort());
console.log("policy learning corpus regression: PASS");
