import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {classifyKnownUntrainedPolicyLayout} from "../lib/policy-known-layout-classification.ts";
const semiAuto=readFileSync(new URL("../lib/policy-intake-semi-auto-n8n.ts",import.meta.url),"utf8");
const worker=readFileSync(new URL("../lib/ai-policy-onboarding-queue-server.ts",import.meta.url),"utf8");
const cases=[
 ["n8n_layout_untrained_oriental_two_wheeler_package","THE ORIENTAL INSURANCE COMPANY LIMITED\nMOTORISED-TWO WHEELERS PACKAGE POLICY - ZONE B\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE"],
 ["n8n_layout_untrained_oriental_misc_class_d_package","THE ORIENTAL INSURANCE COMPANY LIMITED\nMISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE C\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE"],
 ["n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha","THE ORIENTAL INSURANCE COMPANY LIMITED\nORIENTAL BHARAT SOOKSHMA UDYAM SURAKSHA POLICY POLICY SCHEDULE\nRISK DETAILS\nLOCATION OF THE RISK"]
];
test("all known Oriental layouts have stable distinct source classification",()=>{
  for(const [code,pdfText] of cases){
    assert.equal(classifyKnownUntrainedPolicyLayout(pdfText),code);
    assert.ok(semiAuto.includes('"'+code+'"'),"missing safe validation hold "+code);
    assert.match(worker,/extraction\.diagnosticCode\.startsWith\("n8n_layout_untrained_"\)/);
  }
});
test("untrained Oriental product is not mislabeled a retryable n8n outage",()=>{
 const start=semiAuto.indexOf("const parserValidationCodes=new Set([");
 const end=semiAuto.indexOf("]);",start);
 assert.ok(start>0&&end>start);
 const exactSet=semiAuto.slice(start,end);
 for(const [code] of cases)assert.ok(exactSet.includes('"'+code+'"'));
 assert.match(semiAuto,/parserValidationCodes\.has\(code\)/);
 assert.match(semiAuto,/reason: "untrained_or_unverified"/);
 assert.match(worker,/state:layoutNeedsTraining\?"unsupported"/);
});
test("classification remains fail-closed for unrelated products",()=>{
 for(const [,pdfText] of cases){
   assert.equal(classifyKnownUntrainedPolicyLayout(pdfText.replace("THE ORIENTAL INSURANCE COMPANY LIMITED","ANOTHER INSURER")),null);
 }
});
