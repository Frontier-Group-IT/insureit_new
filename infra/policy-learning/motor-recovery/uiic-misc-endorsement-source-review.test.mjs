import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateN8nPolicyIntakeResponse} from "../../../apps/web-portal/lib/policy-intake-n8n-validation.ts";
const node=readFileSync(new URL("./uiic-misc-endorsement-source-review-node.js",import.meta.url),"utf8");
const ids={intakeId:"dd93cfa0-f34c-4548-81db-2a96639f3089",
 documentId:"6acb5076-7f1c-4df3-8155-2c86721e6411",
 requestId:"66666666-6666-4666-8666-666666666666"};
const document=[
 "UNITED INDIA INSURANCE COMPANY LIMITED",
 "ENDORSEMENT SCHEDULE",
 "MISCELLANEOUS PACKAGE POLICY",
 "UIN. IRDAN545RP0049V02199900",
 "Policy Number 2230003126P113835109 Dept. Motor",
 "Endorsement No. 2 Policy Start Date 03/12/2026",
 "Endorsement Effective Date 04/12/2026",
 "Endorsement Type Change in Customer Details",
 "ADDRESS CORRECTION",
 "Insured Name MS CMO",
 "Original Policy schedule references preserved; do not reissue"
].join("\n");
function parse(t){
 const $=name=>({first:()=>({json:name==="Read Policy PDF Text"
  ?{text:t}
  :{intake_id:ids.intakeId,document_id:ids.documentId,request_id:ids.requestId}})});
 return new Function("$input","$",node)({all:()=>[{json:{text:t}}]},$)[0].json;
}
test("n8n extracts original address correction as exactly review-only, never a GCV policy",()=>{
 const x=parse(document);
 assert.equal(x.parser_id,"united_india_misc_endorsement_review_native_pdf");
 assert.equal(x.parser_version,"uiic-misc-endorsement-review-v1");
 assert.equal(x.error_code,"held_uiic_endorsement_requires_review");
 assert.equal(x.ok,false);
 assert.equal(x.validation_passed,false);
 assert.equal(x.review_required,true);
 assert.equal(x.auto_finalize_allowed,false);
 assert.equal(x.fields.length,0);
 assert.equal(Object.keys(x.premium_components).length,0);
 assert.equal(Object.keys(x.checks).length,7);
 assert.ok(Object.values(x.checks).every(v=>v===true));
 assert.throws(()=>validateN8nPolicyIntakeResponse(x,ids),
   {message:"held_uiic_endorsement_requires_review"});
});
test("no forged issuer, certificate-first, missing policy/endorsement/date/type/UIN may claim specific hold",()=>{
 for(const bad of [
  document.replace("UNITED INDIA INSURANCE COMPANY LIMITED","OTHER INSURER"),
  document.replace("ENDORSEMENT SCHEDULE","CERTIFICATE OF INSURANCE"),
  "UNITED INDIA INSURANCE COMPANY LIMITED\nCERTIFICATE OF INSURANCE\n"+document,
  document.replace("Policy Number","Reference Number"),
  document.replace("Endorsement No. 2","Endorsement No. 0"),
  document.replace("Endorsement Effective Date 04/12/2026","Cover Note Date 04/12/2026"),
  document.replace("Endorsement Type Change in Customer Details","Endorsement Type Change in Vehicle Details"),
  document.replace("ADDRESS CORRECTION","VEHICLE REPLACEMENT"),
  document.replace("IRDAN545RP0049V02199900","IRDAN545RP0049V02199901"),
 ]) {
  assert.notEqual(parse(bad).parser_id,"united_india_misc_endorsement_review_native_pdf");
 }
});
test("portal trusts only exact identity-bound seven-boolean, no-data, no-booking review response",()=>{
 const x=parse(document);
 const mutations=[
  {...x,request_id:"77777777-7777-4777-8777-777777777777"},
  {...x,parser_version:"old"},
  {...x,auto_finalize_allowed:true},
  {...x,ok:true},
  {...x,checks:{...x.checks,amendment_type_verified:false}},
  {...x,checks:{...x.checks,extra:true}},
  {...x,fields:[{key:"policy_number",value:"fake"}]},
  {...x,premium_components:{net:1}},
  {...x,warnings:["Different warning"]},
  {...x,error_code:"unknown"},
 ];
 for(const value of mutations){
  try{validateN8nPolicyIntakeResponse(value,ids);assert.fail("invalid contract accepted");}
  catch(err){assert.notEqual(err.message,"held_uiic_endorsement_requires_review",
   "invalid document awarded specific reviewer-only status");}
 }
});
test("working commercial parser families and replacement priority remain in source",()=>{
 for(const token of [
  "scopeCurrentUiicGcvReplacementCertificate",
  "unitedIndiaPunjabTataSigna",
  "unitedIndiaPunjabBharatBenz",
  "unitedIndiaHaryanaMahindra",
  "function unitedIndia(t)",
 ])assert.ok(node.includes(token),token);
});
