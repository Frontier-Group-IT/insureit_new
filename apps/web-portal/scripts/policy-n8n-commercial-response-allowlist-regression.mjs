import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
import test from "node:test";

const root=path.dirname(fileURLToPath(import.meta.url));
const js=readFileSync(path.resolve(root,"../../../infra/n8n-local/parser-fixtures/commercial-review-response-code-node.js"),"utf8");
const execute=new Function("$input","$",js);
const ids={intake_id:"00000000-0000-4000-8000-000000000001",document_id:"00000000-0000-4000-8000-000000000002",request_id:"00000000-0000-4000-8000-000000000003"};
const known=["united_india_gcv_native_pdf","united_india_gcv_punjab_split_gst_native_pdf","united_india_gcv_haryana_mahindra_split_gst_native_pdf"];
const requiredBase=["insurer_verified","policy_identity_verified","insured_name_verified","policy_start_end_verified","issuance_date_evidenced","vehicle_identification_verified","vehicle_make_model_verified","vehicle_class_verified","vehicle_registration_printed","vehicle_idv_verified","od_tp_components_printed","net_od_tp_reconciled","gst_independently_evidenced","gross_net_tax_reconciled"];
const requiredExtra=parser_id=>["uiic_layout",parser_id==="united_india_gcv_native_pdf"?"igst_components_printed":"split_cgst_sgst_components_printed","stamp_accounting_disclosed","stamp_charge_reconciled"];
function fixture(parser_id){return{parser_id,parser_version:"non-tata-cv-v2",ok:true,validation_passed:true,review_required:true,auto_finalize_allowed:false,checks:Object.fromEntries([...requiredBase,...requiredExtra(parser_id)].map(key=>[key,true])),fields:[],warnings:[],premium_components:{}};}
function respond(result){
 const data=execute({first:()=>({json:result})},name=>{assert.equal(name,"Validate Policy Intake Request");return{first:()=>({json:ids})};});
 return data[0].json;
}
test("preserve exact trained UIIC parser identity for all three 18-check profiles",()=>{
 for(const id of known){const response=respond(fixture(id));assert.equal(response.parser_id,id);assert.equal(response.ok,true);assert.equal(Object.keys(response.checks).length,18);}
});
test("do not promote unknown, falsely verified or partially validated parsers",()=>{
 const unknown=respond(fixture("untrained_insurer_product"));
 assert.equal(unknown.ok,false);
 assert.equal(unknown.parser_id,"non_tata_unrecognized_native_pdf");
 const badFlag=fixture(known[2]);badFlag.auto_finalize_allowed=true;
 assert.equal(respond(badFlag).ok,false);
 const partial=fixture(known[2]);partial.checks.insured_name_verified=false;
 const check=respond(partial);
 assert.equal(check.ok,false);
 assert.ok(check.failed_checks.includes("insured_name_verified"));
});

test("surfaces source-specific review blockers even when all 18 primary checks pass",()=>{
 const x=fixture(known[0]);
 x.ok=false;
 x.validation_passed=false;
 x.warnings=["Review required: cpa_disposition_evidenced"];
 const response=respond(x);
 assert.equal(response.ok,false);
 assert.equal(response.error_code,"commercial_verification_failed");
 assert.ok(response.failed_checks.includes("cpa_disposition_evidenced"));

 // A misleading successful flag cannot override unresolved supplemental source evidence.
 const forged=fixture(known[0]);
 forged.warnings=["Review required: engine_number_source_missing"];
 const blocked=respond(forged);
 assert.equal(blocked.ok,false);
 assert.ok(blocked.failed_checks.includes("engine_number_source_missing"));
});

test("nonblocking informational warnings do not invalidate source-verified policies",()=>{
 const x=fixture(known[0]);
 x.warnings=["RTO city optional; PDF does not print a city"];
 const response=respond(x);
 assert.equal(response.ok,true);
 assert.deepEqual(response.failed_checks,[]);
});

test("preserves exact rejected Oriental layout diagnostics, never fields or booking success",()=>{
 for(const code of [
  "n8n_layout_untrained_oriental_misc_class_d_package",
  "n8n_layout_untrained_oriental_two_wheeler_package",
  "oriental_gccv_product_layout_mismatch",
 ]) {
  const candidate={
   ...fixture("oriental_gccv_native_pdf"),
   ok:false,validation_passed:false,
   checks:{insurer_verified:true,trained_gccv_product_verified:false},
   fields:[],error_code:code,
  };
  const result=respond(candidate);
  assert.equal(result.ok,false);
  assert.equal(result.auto_finalize_allowed,false);
  assert.equal(result.error_code,code);
  assert.deepEqual(result.fields,[]);
 }
});
test("never trusts an Oriental error code when output contains policy fields",()=>{
 const candidate={...fixture("oriental_gccv_native_pdf"),ok:false,validation_passed:false,
  error_code:"n8n_layout_untrained_oriental_misc_class_d_package",
  fields:[{key:"policy_number",value:"UNTRUSTED"}],
 };
 const result=respond(candidate);
 assert.equal(result.ok,false);
 assert.equal(result.error_code,"commercial_verification_failed");
});

test("preserves Shriram policy issuance conflict, missing evidence, and residual review",()=>{
 for (const reason of ["source_issuance_date_unverified","source_issuance_date_conflict","source_review_required"]) {
  const x={...fixture("shriram_private_car_package_review_native_pdf"),
   ok:false,validation_passed:false,error_code:reason,fields:[],
   checks:{printed_issuance_date_verified:false}};
  const response=respond(x);
  assert.equal(response.ok,false);
  assert.equal(response.auto_finalize_allowed,false);
  assert.equal(response.error_code,reason);
 }
});


test("rejects malformed or nonboolean source-check keys even if success flags are forged",()=>{
 for(const checks of [
  {"MALFORMED CHECK":false},
  {"source_check_ok":true,"MALFORMED CHECK":false},
  {source_check_ok:true,["x".repeat(66)]:false},
  {"source_check_ok":true,"non_boolean_check":"true"},
 ]) {
  const result=respond({...fixture(known[2]),checks});
  assert.equal(result.ok,false);
  assert.equal(result.validation_passed,false);
  assert.equal(result.auto_finalize_allowed,false);
  assert.equal(result.error_code,"commercial_verification_failed");
 }
});

test("rejects malformed, nonstring, or truncated review warnings without upgrading them to success",()=>{
 const knownGood=fixture(known[2]);
 for(const warnings of [
  ["Review required: BAD-CODE"],
  ["Review required: "],
  ["Review required: unresolved PDF source"],
  [null],
  Array.from({length:31},(_,i)=>"Informational line "+i),
  [...Array.from({length:30},(_,i)=>"Informational line "+i),"Review required: missing_source"],
 ]) {
  const response=respond({...knownGood,warnings});
  assert.equal(response.ok,false);
  assert.equal(response.validation_passed,false);
  assert.equal(response.auto_finalize_allowed,false);
  assert.equal(response.error_code,"commercial_verification_failed");
 }
});

test("United India trained GCV layouts require exactly 18 primary checks",()=>{
 for(const parser of known) {
  for(const count of [1,17,19]) {
   const checks=Object.fromEntries(Array.from({length:count},(_,i)=>["check_"+i,true]));
   const x=respond({...fixture(parser),checks});
   assert.equal(x.ok,false);
   assert.equal(x.auto_finalize_allowed,false);
   assert.equal(x.error_code,"commercial_verification_failed");
  }
  assert.equal(respond(fixture(parser)).ok,true);
 }
});

test("United India 18/18 means exact named checks, not arbitrary green checks",()=>{
 for(const parser of known){
  const valid=fixture(parser);
  const altered={...valid.checks};
  delete altered.insurer_verified;
  altered.fake_check=true;
  assert.equal(Object.keys(altered).length,18);
  const failed=respond({...valid,checks:altered});
  assert.equal(failed.ok,false);
  assert.equal(failed.validation_passed,false);
  assert.equal(failed.auto_finalize_allowed,false);
  const wrongTax={...valid.checks};
  if(parser==="united_india_gcv_native_pdf"){
   delete wrongTax.igst_components_printed;
   wrongTax.split_cgst_sgst_components_printed=true;
  } else {
   delete wrongTax.split_cgst_sgst_components_printed;
   wrongTax.igst_components_printed=true;
  }
  assert.equal(respond({...valid,checks:wrongTax}).ok,false);
 }
});

test("Oriental original-source 2W/property candidates remain review-only even with forged green flags",()=>{
 const ids=["oriental_two_wheeler_package_native_pdf","oriental_bharat_sookshma_udyam_suraksha_native_pdf"];
 for(const id of ids){
   const x={parser_id:id,parser_version:"original-source-review-v1",ok:false,validation_passed:false,
     review_required:true,auto_finalize_allowed:false,checks:{issuer_evidenced:true,product_evidenced:true},
     fields:[],warnings:["Review required: canonical_product_handoff_not_enabled"],premium_components:{}};
   const response=respond(x);
   assert.equal(response.parser_id,id);
   assert.equal(response.ok,false);
   assert.equal(response.validation_passed,false);
   assert.equal(response.auto_finalize_allowed,false);
   assert.equal(response.error_code,id===ids[0]
     ?"n8n_layout_untrained_oriental_two_wheeler_package"
     :"n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha");
   // Corrupt downstream flags must not create a bookable response.
   const forged=respond({...x,ok:true,validation_passed:true,warnings:[]});
   assert.equal(forged.ok,false);
   assert.equal(forged.auto_finalize_allowed,false);
 }
});
