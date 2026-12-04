import test from "node:test";
import assert from "node:assert/strict";
import {assessAgentCCandidate as assess,CASES} from "../extensions/agent-c-source-candidate.mjs";

const fixtures=[
 ["PIR-261202-41FF80","non_motor",
  "IFFCO - TOKIO GENERAL INSURANCE CO. LTD\nContractors Plant and Machinery - Policy Schedule",
  "IFFCO Tokio","Contractors Plant and Machinery","iffco_cpm"],
 ["PIR-261202-9A7F7D","non_motor",
  "IFFCO-TOKIO GENERAL INSURANCE CO. LTD\nIFFCO TOKIO Flexi Property Protector Policy - Schedule Cum Tax Invoice",
  "IFFCO Tokio","Flexi Property Protector","iffco_flexi"],
 ["PIR-261202-26A988","non_motor",
  "IFFCO-TOKIO GENERAL INSURANCE CO. LTD\nMarine Inland Specific Voyage Policy Schedule cum Tax Invoice",
  "IFFCO Tokio","Marine Inland Specific Voyage","iffco_marine"],
 ["PIR-261202-D95E82","motor",
  "UNIVERSAL SOMPO GENERAL INSURANCE COMPANY LIMITED\nPRODUCT NAME : MOTOR - PRIVATE CAR PACKAGE POLICY",
  "Universal Sompo","Private Car Package","sompo_car"],
 ["PIR-261202-C18AE5","motor",
  "The Oriental Insurance Company Limited\nMISCELLANEOUS CLASS D VEHICLES PACKAGE POLICY\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE",
  "Oriental Insurance","Miscellaneous Class D Package","oriental_class_d"]
];
const data=(c)=>{
 const [id,line,nativeText,insurer,product,layout]=c;
 return {sourceVerified:true,currentDocumentMatched:true,documentId:"synthetic-original-current-id",
 fingerprint:"a".repeat(64),businessLine:line,nativeText,
 fields:{insurer,product,policyNumber:"SYNTHETIC-ONLY",insuredName:"Synthetic Insured",
 issuanceDate:"2026-12-01",startDate:"2026-12-02",
 endDate:layout==="iffco_marine"?null:"2027-12-01",
 expiryType:layout==="iffco_marine"?"end_of_voyage":null,
 sumInsuredPaise:50000000,registrationOrChassis:"SYNTH-CHASSIS",
 chassisNumber:"SYNTH-CHASSIS",engineNumber:"SYNTH-ENGINE",
 equipmentSerial:"SYNTH-EQUIP",occupancy:"SYNTH-OCCUPANCY",
 riskLocation:"Synthetic City",voyageFrom:"Synthetic Origin",voyageTo:"Synthetic Destination",
 transitMode:"Rail/Road",riskDescription:"Synthetic property",
 premium:{netPaise:10000,taxPaise:1800,stampPaise:0,roundingPaise:0,grossPaise:11800}}};
};
test("scope contains exactly five and no foreign intake admitted",()=>{
 assert.equal(Object.keys(CASES).length,5);
 assert.equal(assess("PIR-OTHER",data(fixtures[0])).eligible,false);
});
for(const c of fixtures){
 test(c[0]+" exact source insurer/product is candidate eligible, NEVER auto-bookable",()=>{
  const v=assess(c[0],data(c));
  assert.equal(v.eligible,true,v.reason);
  assert.equal(v.layout,c[5]);
  assert.equal(v.autoBookAllowed,false);
 });
 test(c[0]+" rejects different live source insurer/product and false source attestations",()=>{
  assert.equal(assess(c[0],{...data(c),sourceVerified:false}).eligible,false);
  assert.equal(assess(c[0],{...data(c),currentDocumentMatched:false}).eligible,false);
  for(const other of fixtures.filter(x=>x!==c))
   assert.equal(assess(c[0],data(other)).eligible,false,c[0]+" must reject "+other[0]);
 });
}
test("Marine's event-only expiry is not silently invented as a date",()=>{
 const c=fixtures[2],e=data(c);
 assert.equal(assess(c[0],e).eligible,true);
 for(const endDate of ["2027-01-01","2028-01-01"]){
  assert.equal(assess(c[0],{...e,fields:{...e.fields,endDate}}).eligible,false);
 }
});
test("rejects wrong details, tampered money or unsafe rounding",()=>{
 const c=fixtures[4],base=data(c);
 for(const e of [
 {...base,fields:{...base.fields,insurer:"Unrelated Insurance"}},
 {...base,fields:{...base.fields,insuredName:""}},
 {...base,fields:{...base.fields,issuanceDate:"2026-02-31"}},
 {...base,fields:{...base.fields,engineNumber:""}},
 {...base,fields:{...base.fields,premium:{...base.fields.premium,grossPaise:11900}}},
 {...base,fields:{...base.fields,premium:{...base.fields.premium,roundingPaise:51}}},
 ])assert.equal(assess(c[0],e).eligible,false);
});


test("Motor native candidate IDV alone satisfies source amount admission without invented sum insured",()=>{
 for(const index of [3,4]){
  const c=fixtures[index],v=data(c);
  delete v.fields.sumInsuredPaise;
  v.fields.idvPaise=50000000;
  const result=assess(c[0],v);
  assert.equal(result.eligible,true,c[0]+": "+result.reason);
  assert.equal(result.autoBookAllowed,false);
  v.fields.idvPaise=0;
  assert.equal(assess(c[0],v).reason,"motor_idv_not_verified");
 }
});
test("conflicting Motor IDV and printed insured value cannot be silently conflated",()=>{
 for(const index of [3,4]){
  const c=fixtures[index],v=data(c);
  v.fields.idvPaise=49999999;
  assert.equal(assess(c[0],v).reason,"motor_idv_sum_insured_conflict");
 }
});
test("Non Motor keeps sum insured required and never substitutes a vehicle IDV",()=>{
 for(const index of [0,1,2]){
  const c=fixtures[index],v=data(c);
  delete v.fields.sumInsuredPaise;
  v.fields.idvPaise=50000000;
  assert.equal(assess(c[0],v).reason,"sum_insured_not_verified");
 }
});
