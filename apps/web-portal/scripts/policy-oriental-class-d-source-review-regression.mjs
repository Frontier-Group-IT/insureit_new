import assert from "node:assert/strict";
import {createRequire} from "node:module";
import test from "node:test";
const require=createRequire(import.meta.url);
const {parseOrientalClassDSource:parse}=require("../../../infra/n8n-local/parser-fixtures/oriental-class-d-source-review-parser.cjs");
const header="The Oriental Insurance Company Limited\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE\nMISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE C\nPolicy No : 123456/31/2027/9999\nInsured's Name : TEST CUSTOMER (GSTIN: 0)\nPeriod of Insurance : FROM 17:57 ON 28/11/2026 TO MIDNIGHT OF 27/11/2027\nHR 30 W 3773 RTO Palwal 3105NH04K984538F DI-50 S1 Cowl Chassis 2760 2020 0+1 55 DIESEL\n3,65,000\n";
const inline="B. LIABILITY\nA. OWN DAMAGE\nADD :BASIC TP COVER 7,267.00\nBASIC TP TOTAL 7,267.00\nADD :PA FOR OWNER DRIVER-GR36A 320.00\nADD :LL-PAID DRIVER 50.00\nTP TOTAL 7,637.00\nTOTAL PREMIUM 8,661.00\nADD :IGST 1,559.00\nSTAMP DUTY 0.50\nTOTAL AMOUNT 10,220.00\nAttached to and forming part of policy number\nOD TOTAL 1,024.00";
const grouped="B. LIABILITY\nA. OWN DAMAGE\nADD :BASIC TP COVER\nBASIC TP TOTAL\nADD :PA FOR OWNER DRIVER-GR36A\nADD :LL-PAID DRIVER\nCONDUCTOR,CLEANER-IMT-28\nTP TOTAL\nTOTAL PREMIUM\nADD :IGST\nSTAMP DUTY\nTOTAL AMOUNT\n7,267.00\n7,267.00\n320.00\n50.00\n7,637.00\n8,661.00\n1,559.00\n0.50\n10,220.00\nAttached to and forming part of policy number\nBASIC OD COVER\nBASIC OD TOTAL\nADD :IMT23-COVERAGE FOR IMT 21\nLESS :SIP DISCOUNT\nOD TOTAL\nMOTOR TOTAL OD\n4,453.00\n4,453.00\n667.95\n4,097.00\n1,024.00\n1,024.00";
test("source layout and grouped PDF text agree on all source-value checks",()=>{
 const a=parse(header+inline),b=parse(header+grouped);
 for(const p of [a,b]){
  assert.equal(p.parser_id,"oriental_misc_class_d_package_native_pdf");
  assert.equal(Object.values(p.checks).filter(Boolean).length,15);
  assert.deepEqual(p.failed_checks,["signature_cryptography_verified"]);
  assert.equal(p.premium_components.od,1024);
  assert.equal(p.premium_components.tp,7637);
  assert.equal(p.premium_components.net,8661);
  assert.equal(p.premium_components.gst,1559);
  assert.equal(p.premium_components.gross,10220);
  assert.equal(p.premium_components.stampDuty,0.5);
  assert.equal(p.ok,false);
  assert.equal(p.review_required,true);
  assert.equal(p.auto_finalize_allowed,false);
  assert.equal(p.fields.some(f=>f.key==="policy_issuance_date"),false);
 }
});
test("tax label removed or amount changed blocks source verification",()=>{
 for(const text of [header+inline.replace("ADD :IGST","MISSING TAX LABEL"),header+inline.replace("10,220.00","11,220.00"),header+inline.replace("7,637.00","7,000.00"),header+inline.replace("BASIC TP TOTAL","MISSING TP LABEL")]){
  const p=parse(text);
  assert.ok(p.failed_checks.length>=1);
  assert.equal(p.auto_finalize_allowed,false);
 }
});
test("insurer and other Oriental products cannot inherit Class D parser",()=>{
 assert.equal(parse(header.replace("The Oriental Insurance Company Limited","New India Insurance Company")),null);
 assert.equal(parse(header.replace("MISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE C","MOTORISED-TWO WHEELERS PACKAGE POLICY - ZONE B")),null);
 assert.equal(parse("random PDF bytes"),null);
});

test("website independently validates Class D source evidence but never authorizes booking",async()=>{
 const fs=require("node:fs");
 const source=fs.readFileSync(new URL("../lib/policy-intake-n8n-validation.ts",import.meta.url),"utf8");
 assert.match(source,/classifyOrientalClassDReview\(value, ids\)/);
 const {classifyOrientalClassDReview:classify}=await import("../lib/policy-oriental-class-d-source-review.mjs");
 const ids={intakeId:"11111111-1111-4111-8111-111111111111",
   documentId:"22222222-2222-4222-8222-222222222222",
   requestId:"33333333-3333-4333-8333-333333333333"};
 const parsed=parse(header+inline);
 // Published n8n response wrapper projects both named review warnings
 // into failed_checks, in addition to the source signature hold.
 const payload={...parsed,intake_id:ids.intakeId,
   document_id:ids.documentId,request_id:ids.requestId,
   error_code:"n8n_layout_untrained_oriental_misc_class_d_package",
   failed_checks:["signature_cryptography_verified",
     "canonical_class_d_motor_handoff_not_certified",
     "signed_issuance_date_must_be_verified_from_original_pdf"]};
 const hold="n8n_oriental_class_d_canonical_handoff_required";
 const invalid="n8n_oriental_class_d_source_contract_invalid";
 assert.equal(classify(payload,ids),hold);
 assert.equal(classify({...payload,request_id:"other"},ids),invalid);
 assert.equal(classify({...payload,ok:true},ids),invalid);
 assert.equal(classify({...payload,auto_finalize_allowed:true},ids),invalid);
 assert.equal(classify({...payload,checks:{...payload.checks,signature_cryptography_verified:true}},ids),invalid);
 assert.equal(classify({...payload,premium_components:{...payload.premium_components,gross:10221}},ids),invalid);
 assert.equal(classify({...payload,premium_components:{...payload.premium_components,stampDuty:2}},ids),invalid);
 assert.equal(classify({...payload,fields:[...payload.fields,
   {key:"policy_issuance_date",label:"policy_issuance_date",value:"2026-11-28",
    confidence:null,page:null,evidence:"Original Oriental Class D PDF schedule, requires independent CMS verification"}]},ids),invalid);
});

test("Class D enters n8n source-review path but never the commercial booking adapter",()=>{
 const fs=require("node:fs");
 const adapter=fs.readFileSync(new URL("../lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
 const workbench=fs.readFileSync(new URL("../lib/policy-intake-semi-auto-n8n.ts",import.meta.url),"utf8");
 assert.match(adapter,/knownUntrained==="n8n_layout_untrained_oriental_misc_class_d_package"\)\s*return null/);
 assert.match(adapter,/knownUntrained==="n8n_layout_untrained_oriental_two_wheeler_package"/);
 assert.match(adapter,/knownUntrained==="n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha"/);
 assert.match(workbench,/n8n_oriental_class_d_canonical_handoff_required/);
 assert.match(workbench,/n8n_oriental_class_d_source_contract_invalid/);
});

test("Class D maps verified source CPA out of printed TP exactly once, with no booking",async()=>{
 const {mapOrientalClassDReviewPremium:map}=await import("../lib/policy-oriental-class-d-source-review.mjs");
 const ids={intakeId:"11111111-1111-4111-8111-111111111111",
   documentId:"22222222-2222-4222-8222-222222222222",
   requestId:"33333333-3333-4333-8333-333333333333"};
 const source=parse(header+inline);
 const payload={...source,intake_id:ids.intakeId,document_id:ids.documentId,
  request_id:ids.requestId,error_code:"n8n_layout_untrained_oriental_misc_class_d_package",
  failed_checks:["signature_cryptography_verified",
   "canonical_class_d_motor_handoff_not_certified",
   "signed_issuance_date_must_be_verified_from_original_pdf"]};
 const mapped=map(payload,ids);
 assert.deepEqual(mapped,{
  od:"1024",addOnPremium:"0",tp:"7317",cpa:"320",cpaOpted:"Yes",
 });
 assert.equal(Number(mapped.od)+Number(mapped.tp)+Number(mapped.cpa),8661);
 assert.equal(Number(mapped.tp)+Number(mapped.cpa),7637);
 assert.throws(()=>map({...payload,request_id:"changed"},ids),/oriental_class_d_source_not_certified/);
 assert.throws(()=>map({...payload,premium_components:{...payload.premium_components,net:8662}},ids),
   /oriental_class_d_source_not_certified/);
 assert.throws(()=>map({...payload,ok:true},ids),/oriental_class_d_source_not_certified/);
});
