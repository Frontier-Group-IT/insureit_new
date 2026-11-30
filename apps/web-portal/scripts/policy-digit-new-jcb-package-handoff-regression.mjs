import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {certifiedDigitNewJcbProduct as product} from "../lib/policy-digit-new-jcb-package-handoff.mjs";
const original=()=>({
 parserId:"go_digit_jcb_new_unregistered_native_pdf",
 checksPassed:18,warnings:[],
 fields:[{key:"policy_product",value:"Digit Commercial Vehicle Insurance",evidence:"Native PDF policy schedule"}],
 mappedVehicleClass:"MISD",mappedProduct:"",registrationMode:"unregistered",
 eligibleBySource:true,commercialPremium:{od:1300,tp:5000,net:6300,gst:1134,gross:7434},
 candidateCanonicalPremium:{od:"1300",tp:"4500",cpa:"500",addOnPremium:"0",cpaOpted:"Yes"},
});
test("exact certified NEW JCB PDF with OD and TP yields Package only",()=>{
 assert.equal(product(original()),"Package");
 const handoff=readFileSync(new URL("../app/policy-intakes/handoff-actions.ts",import.meta.url),"utf8");
 assert.match(handoff,/certifiedDigitNewJcbProduct\(/);
 assert.match(handoff,/policyProduct:certifiedDigitPackage\|\|mapped\.next\.policyProduct/);
 assert.match(handoff,/assessGoDigitNewJcbDirectConversion\(\{/);
});
test("untrained, TP-only and unverified insurer/product/class cannot be promoted",()=>{
 const mutations=[
  {parserId:"go_digit_cv_native_pdf"},
  {parserId:"oriental_misc_class_d_package_native_pdf"},
  {checksPassed:17},{warnings:["Review required: source_mismatch"]},
  {eligibleBySource:false},{mappedVehicleClass:"GCV"},
  {mappedProduct:"Third Party"},{registrationMode:"registered"},
  {commercialPremium:{od:0,tp:5000,net:5000,gst:900,gross:5900}},
  {commercialPremium:{od:1300,tp:0,net:1300,gst:234,gross:1534}},
  {candidateCanonicalPremium:null},
  {fields:[{key:"policy_product",value:"Digit Commercial Vehicle Insurance",evidence:"Unverified metadata"}]},
  {fields:[{key:"policy_product",value:"Private Car Package",evidence:"Native PDF policy schedule"}]},
  {fields:[{key:"policy_product",value:"Digit Commercial Vehicle Insurance",evidence:"Native PDF policy schedule"},
           {key:"policy_product",value:"Digit Commercial Vehicle Insurance",evidence:"Native PDF policy schedule"}]},
 ];
 for(const mutation of mutations) assert.equal(product({...original(),...mutation}),"",JSON.stringify(Object.keys(mutation)));
});
