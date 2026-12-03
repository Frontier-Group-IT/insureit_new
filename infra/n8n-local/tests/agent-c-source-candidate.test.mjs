import test from "node:test";
import assert from "node:assert/strict";
import { assessAgentCCandidate as assess, CASES } from "../extensions/agent-c-source-candidate.mjs";

const orientalMotor = "THE ORIENTAL INSURANCE COMPANY LIMITED\nMISCELLANEOUS CLASS D VEHICLES PACKAGE POLICY\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE";
const orientalProperty = "THE ORIENTAL INSURANCE COMPANY LIMITED\nORIENTAL BHARAT SOOKSHMA UDYAM SURAKSHA\nLOCATION OF THE RISK";
function base(businessLine, nativeText) {
 return { sourceVerified:true,currentDocumentMatched:true,documentId:"synthetic-current-id",
  fingerprint:"synthetic-current-fingerprint",businessLine,nativeText,
  fields:{insurer:"The Oriental Insurance Company Limited",product:businessLine==="motor"?"Miscellaneous Class D Vehicles Package Policy":"Oriental Bharat Sookshma Udyam Suraksha",
   policyNumber:"SYNTHETIC-ONLY",insuredName:"Synthetic Insured",issuanceDate:"2026-12-01",
   startDate:"2026-12-02",endDate:"2027-12-01",sumInsuredPaise:50000000,
   registrationOrChassis:"SYNTH-CHASSIS",engineNumber:"SYNTH-ENGINE",vehicleClass:"Class D",
   riskLocation:"Synthetic City",riskDescription:"Synthetic property",
   premium:{netPaise:10000,taxPaise:1800,grossPaise:11800}}};
}
test("all exactly five cases are scoped; no foreign intake admitted",()=>{
 assert.equal(Object.keys(CASES).length,5);
 assert.equal(assess("PIR-OTHER",base("motor",orientalMotor)).eligible,false);
});
for(const id of ["PIR-261202-41FF80","PIR-261202-9A7F7D","PIR-261202-26A988"]){
 test(id+" source-positive non-motor candidate, never booked",()=>{
   const r=assess(id,base("non_motor",orientalProperty));
   assert.equal(r.eligible,true);assert.equal(r.autoBookAllowed,false);
   assert.equal(r.route,"proposed_non_motor_verified_handoff");
 });
 test(id+" rejects motor document and unverified original",()=>{
   assert.equal(assess(id,base("non_motor",orientalMotor)).eligible,false);
   assert.equal(assess(id,{...base("non_motor",orientalProperty),sourceVerified:false}).eligible,false);
 });
}
test("C18AE5 source-positive motor candidate is not booking permission",()=>{
 const r=assess("PIR-261202-C18AE5",base("motor",orientalMotor));
 assert.equal(r.eligible,true);assert.equal(r.autoBookAllowed,false);
});
test("D95E82 remains blocked without independent source layout training",()=>{
 const r=assess("PIR-261202-D95E82",base("motor","UNKNOWN INSURANCE CERTIFICATE"));
 assert.equal(r.eligible,false);assert.equal(r.reason,"new_layout_not_source_trained");
});
test("motor case never routes property through motor booking",()=>{
 assert.equal(assess("PIR-261202-C18AE5",base("motor",orientalProperty)).eligible,false);
});
test("wrong insurer, stale PDF, missing identity, tax mismatch fail closed",()=>{
 const b=base("motor",orientalMotor);
 for(const e of [
  {...b,fields:{...b.fields,insurer:"Unrelated Insurance"}},
  {...b,currentDocumentMatched:false},
  {...b,fields:{...b.fields,insuredName:""}},
  {...b,fields:{...b.fields,premium:{netPaise:10000,taxPaise:1800,grossPaise:11801}}},
  {...b,fields:{...b.fields,issuanceDate:"2026-02-31"}},
  {...b,fields:{...b.fields,engineNumber:""}},
 ]) assert.equal(assess("PIR-261202-C18AE5",e).eligible,false);
});
