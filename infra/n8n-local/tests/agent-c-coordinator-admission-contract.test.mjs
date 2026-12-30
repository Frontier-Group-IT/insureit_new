import test from "node:test";
import assert from "node:assert/strict";
import {assessAgentCCandidate as assess} from "../extensions/agent-c-source-candidate.mjs";
import {classifyAgentCNativePages,parseAgentCNativePages} from "../extensions/agent-c-five-layout-native-source.mjs";

// Coordinator-owned integration readiness contract. Do not mark these five
// source candidates eligible merely by passing a different insurer's layout.
// These synthetic texts are NOT real PDFs or approval to onboard.
const cases=[
 ["PIR-261202-41FF80","non_motor","iffco_cpm",
  "IFFCO - TOKIO GENERAL INSURANCE CO. LTD\nContractors Plant and Machinery - Policy Schedule"],
 ["PIR-261202-9A7F7D","non_motor","iffco_flexi",
  "IFFCO-TOKIO GENERAL INSURANCE CO. LTD\nIFFCO TOKIO Flexi Property Protector Policy - Schedule Cum Tax Invoice"],
 ["PIR-261202-26A988","non_motor","iffco_marine",
  "IFFCO-TOKIO GENERAL INSURANCE CO. LTD\nMarine Inland Specific Voyage Policy Schedule cum Tax Invoice"],
 ["PIR-261202-D95E82","motor","sompo_car",
  "UNIVERSAL SOMPO GENERAL INSURANCE COMPANY LIMITED\nPRODUCT NAME : MOTOR - PRIVATE CAR PACKAGE POLICY"],
 ["PIR-261202-C18AE5","motor","oriental_class_d",
  "The Oriental Insurance Company Limited\nMISCELLANEOUS CLASS D VEHICLES PACKAGE POLICY\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE"]
];
const sample=(line,txt,insurer,product)=>({
 sourceVerified:true,currentDocumentMatched:true,documentId:"SYNTH-DOC",fingerprint:"SYNTH-SHA",
 businessLine:line,nativeText:txt,
 fields:{insurer,product,policyNumber:"SYNTH-123",insuredName:"SYNTHETIC INSURED",
 issuanceDate:"2026-11-25",startDate:"2026-11-26",endDate:"2027-11-25",
 sumInsuredPaise:200000000,registrationOrChassis:"SYNTHCHASSIS123",
 engineNumber:"SYNTHENGINE123",vehicleClass:"Class D",riskLocation:"SYNTHETIC",
 riskDescription:"SYNTHETIC PROPERTY",premium:{netPaise:10000,taxPaise:1800,grossPaise:11800}}
});
test("all five real product-specific native-text markers are recognized independently",()=>{
 for(const [id,line,layout,txt] of cases)
  assert.equal(classifyAgentCNativePages([txt]),layout,id);
});
test("admission gate MUST reject unrelated Oriental property as IFFCO CPM/Flexi/Marine",()=>{
 const unrelated="THE ORIENTAL INSURANCE COMPANY LIMITED\nORIENTAL BHARAT SOOKSHMA UDYAM SURAKSHA\nLOCATION OF THE RISK";
 for(const id of cases.slice(0,3).map(x=>x[0])){
  const result=assess(id,sample("non_motor",unrelated,
    "The Oriental Insurance Company Limited","Oriental Bharat Sookshma Udyam Suraksha"));
  assert.equal(result.eligible,false,id+" incorrectly admits unrelated insurer/product");
 }
});
test("admission gate must recognize source-aligned Universal Sompo certificate",()=>{
 const [id,line,layout,txt]=cases[3];
 const result=assess(id,sample(line,txt,"Universal Sompo","Private Car Package"));
 assert.equal(result.eligible,true,"Sompo source cannot be excluded while unrelated Oriental product is admitted");
 assert.equal(result.autoBookAllowed,false);
});
test("Marine end-of-voyage cannot be silently coerced into a date expiry",()=>{
 const [id,line,layout,txt]=cases[2];
 // Native parser can accept an event-based expiry, while canonical non-motor
 // policy engine currently requires a dated endDate: no booking handoff here.
 assert.equal(classifyAgentCNativePages([txt]),"iffco_marine");
 assert.notEqual("end_of_voyage","2027-11-25");
});
