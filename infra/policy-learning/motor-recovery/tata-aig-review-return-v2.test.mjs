import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateN8nPolicyIntakeResponse} from "../../../apps/web-portal/lib/policy-intake-n8n-validation.ts";

const code=readFileSync(new URL("./tata-aig-review-return-v2.js",import.meta.url),"utf8");
const ids={
  intakeId:"11111111-1111-4111-8111-111111111111",
  documentId:"22222222-2222-4222-8222-222222222222",
  requestId:"33333333-3333-4333-8333-333333333333",
};
const keys=[
 "current_insurer_verified","supported_layout_verified","policy_identity_verified",
 "insured_present","vehicle_identity_verified","vehicle_registration_status_verified",
 "vehicle_specs_verified","rto_resolved","idv_verified","coverage_periods_verified",
 "basic_od_ncb_reconciled","itemized_addons_reconciled","liability_components_reconciled",
 "net_premium_reconciled","tax_premium_reconciled","gross_premium_reconciled",
 "receipt_date_document_consistent","policy_number_receipt_agree"
];
function sample(failing=["vehicle_identity_verified"]) {
 const checks=Object.fromEntries(keys.map(k=>[k,!failing.includes(k)]));
 return {
  ok:false,parser_id:"tata_aig_private_car_package_n8n_native_pdf",
  parser_version:"tata-aig-layout-v1",
  review_required:true,auto_finalize_allowed:false,printed_issue_date_ambiguous:false,
  checks,checks_passed:keys.length-failing.length,failed_checks:failing,
  fields:{insured_name:"SENSITIVE TEST",policy_number:"SENSITIVE"},
 };
}
function run(candidate){
 return new Function("$input","$",code)(
  {first:()=>({json:candidate})},
  name=>{assert.equal(name,"Validate Policy Intake Request");return {
   first:()=>({json:{intake_id:ids.intakeId,document_id:ids.documentId,request_id:ids.requestId}})};}
 )[0].json;
}
test("Tata failed 17/18 identity proof is safely classified without false acceptance",()=>{
 const result=run(sample());
 assert.equal(result.ok,false);
 assert.equal(result.auto_finalize_allowed,false);
 assert.deepEqual(result.failed_checks,["vehicle_identity_verified"]);
 assert.equal(result.checks_passed,17);
 assert.ok(!("fields" in result));
 assert.ok(!("premium_components" in result));
 assert.throws(()=>validateN8nPolicyIntakeResponse(result,ids),
  /n8n_failed_checks__vehicle_identity_verified/);
});
test("multiple actual checks are retained for all similarly shaped Tata PDFs",()=>{
 const result=run(sample(["vehicle_identity_verified","tax_premium_reconciled"]));
 assert.equal(result.checks_passed,16);
 assert.throws(()=>validateN8nPolicyIntakeResponse(result,ids),
  /n8n_failed_checks__tax_premium_reconciled__vehicle_identity_verified/);
});
test("tampered check sets and identities fail closed",()=>{
 const base=run(sample());
 const bad=[
  {...base,checks_passed:18},
  {...base,failed_checks:["unknown_check"]},
  {...base,checks:{...base.checks,vehicle_identity_verified:true}},
  {...base,document_id:"44444444-4444-4444-8444-444444444444"},
  {...base,auto_finalize_allowed:true},
  {...base,failed_checks:[]},
 ];
 for(const candidate of bad)
  assert.throws(()=>validateN8nPolicyIntakeResponse(candidate,ids));
});
test("failure does not pass OCR fields or allow booking",()=>{
 const result=run(sample());
 assert.equal(result.error_code,"tata_aig_not_fully_verified");
 assert.equal(result.review_required,true);
 assert.ok(!JSON.stringify(result).includes("SENSITIVE"));
 assert.ok(!JSON.stringify(result).includes("signed_url"));
});
