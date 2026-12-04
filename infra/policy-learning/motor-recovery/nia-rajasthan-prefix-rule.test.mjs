import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {certifyNiaRajasthanRtoOnlyPrefix,NIA_RAJASTHAN_RTO_RULE_ID} from "../../../apps/web-portal/lib/policy-nia-rajasthan-rto-source.mjs";

const baseChecks=[
  "insurer_verified","policy_identity_verified","insured_name_verified",
  "policy_start_end_verified","issuance_date_evidenced","vehicle_identification_verified",
  "vehicle_make_model_verified","vehicle_class_verified","vehicle_registration_printed",
  "vehicle_idv_verified","od_tp_components_printed","net_od_tp_reconciled",
  "gst_independently_evidenced","gross_net_tax_reconciled",
  "nia_layout","registration_complete"
];
const fields=[
  ["policy_number","123456789012"],["insured_name","TEST CUSTOMER"],
  ["vehicle_registration_number","RJ-02"],["vehicle_registration_status","registration_pending"],
  ["vehicle_manufacturing_year","2026"],["vehicle_chassis_number","MA3EJKD1S00654321"],
  ["vehicle_engine_number","D13A8765432190"]
].map(([key,value])=>({key,value,label:key,confidence:null,page:1,evidence:"Printed certificate"}));
function sample(){
  return {
    contract_version:"1",parser_id:"new_india_cv_native_pdf",parser_version:"non-tata-cv-v2",
    extraction_method:"native_pdf_text",ok:false,validation_passed:false,
    review_required:true,auto_finalize_allowed:false,
    checks:Object.fromEntries(baseChecks.map(k=>[k,k!=="registration_complete"])),
    failed_checks:["registration_complete"],
    warnings:["Registration evidence is missing or is not a recognized unregistered RTO prefix.",
      "Review required: registration_complete"],
    fields:structuredClone(fields),
  };
}
const source="THE NEW INDIA ASSURANCE COMPANY\nMotor policy\nRegistration no. RJ-02\n"
  +"Vehicle Chassis: MA3EJKD1S00654321 Engine: D13A8765432190\n"
  +"Verified insurance schedule and premium details follow.".repeat(4);

test("RJ-02 same-looking NIA source becomes unregistered, never a registered plate",()=>{
  assert.equal(NIA_RAJASTHAN_RTO_RULE_ID,"nia_rj_rto_only_unregistered_v1");
  const payload=sample();
  const accepted=certifyNiaRajasthanRtoOnlyPrefix(payload,source);
  assert.notEqual(accepted,payload);
  assert.equal(accepted.ok,true);
  assert.equal(accepted.validation_passed,true);
  assert.deepEqual(accepted.failed_checks,[]);
  assert.deepEqual(accepted.warnings,[]);
  assert.equal(accepted.checks.registration_complete,true);
  assert.equal(accepted.fields.find(f=>f.key==="vehicle_registration_status").value,"unregistered");
  assert.equal(accepted.fields.find(f=>f.key==="vehicle_registration_number").value,"RJ-02");
  assert.equal(payload.ok,false);
  assert.equal(payload.fields.find(f=>f.key==="vehicle_registration_status").value,"registration_pending");
});
test("other Rajasthan RTO-only prefixes follow identical rule automatically",()=>{
  const payload=sample();
  payload.fields.find(f=>f.key==="vehicle_registration_number").value="RJ-14";
  assert.equal(certifyNiaRajasthanRtoOnlyPrefix(payload,source.replace("RJ-02","RJ-14")).ok,true);
  assert.equal(certifyNiaRajasthanRtoOnlyPrefix(payload,source),payload);
});
test("no shortcut for different insurer, different parser or any OTHER failed check",()=>{
  for(const edit of [
    p=>p.parser_id="united_india_gcv_native_pdf",
    p=>p.parser_version="future-unknown-version",
    p=>p.checks.gross_net_tax_reconciled=false,
    p=>p.checks.vehicle_make_model_verified=false,
    p=>p.failed_checks.push("policy_identity_verified"),
    p=>p.warnings.push("Premium mismatch"),
    p=>p.ok=true,
    p=>p.validation_passed=true,
  ]){
    const p=sample();edit(p);
    assert.equal(certifyNiaRajasthanRtoOnlyPrefix(p,source),p);
  }
});
test("no shortcut for a real plate, missing original source, or fabricated identifiers",()=>{
  for(const edit of [
    p=>p.fields.find(f=>f.key==="vehicle_registration_number").value="RJ-02-AB-1234",
    p=>p.fields.find(f=>f.key==="vehicle_registration_number").value="MP-02",
    p=>p.fields.find(f=>f.key==="vehicle_registration_status").value="registered",
    p=>p.fields.find(f=>f.key==="vehicle_chassis_number").value="INVALID",
    p=>p.fields.find(f=>f.key==="vehicle_engine_number").value="BAD",
    p=>p.fields.find(f=>f.key==="vehicle_manufacturing_year").value="unknown",
  ]){
    const p=sample();edit(p);
    assert.equal(certifyNiaRajasthanRtoOnlyPrefix(p,source),p);
  }
  for(const modified of [
    source.replace("Registration no. RJ-02","Registration no. RJ-03"),
    source.replace("MA3EJKD1S00654321","X".repeat(17)),
    source.replace("D13A8765432190","X".repeat(14)),
    source.replace("NEW INDIA ASSURANCE","SOME OTHER INSURER"),
  ]){
    const p=sample();
    assert.equal(certifyNiaRajasthanRtoOnlyPrefix(p,modified),p);
  }
});
test("adapter changes no working parser, PDF, customer, policy or booked records",()=>{
  const nonTata=readFileSync(new URL("../../../apps/web-portal/lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
  assert.match(nonTata,/certifyNiaRajasthanRtoOnlyPrefix\(payload,sourceText\)/);
  assert.match(nonTata,/insurer==="new_india_cv_native_pdf"/);
  assert.match(nonTata,/NIA_RAJASTHAN_RTO_CERTIFICATION_EVIDENCE/);
  assert.ok(nonTata.includes("const read=validate(payload, insurer, requestIds, signature)"));
  const helper=readFileSync(new URL("../../../apps/web-portal/lib/policy-nia-rajasthan-rto-source.mjs",import.meta.url),"utf8");
  assert.doesNotMatch(helper,/\bfetch\s*\(|\bupdate\s+public\.|\bdelete\s+from\b|\brpc\s*\(/i);
});
