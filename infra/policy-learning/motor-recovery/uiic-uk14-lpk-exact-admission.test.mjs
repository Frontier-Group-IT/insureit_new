import test from "node:test";
import assert from "node:assert/strict";
import { assessUiicGcvDirectConversion } from "../../../apps/web-portal/lib/policy-commercial-direct-eligibility.ts";

const base={
  insured_name:"SAMPLE TRANSPORT",policy_number:"2230003126P113797727",
  insurer_name:"United India Insurance Company Limited",
  policy_issuance_date:"2026-12-03",
  policy_start_date:"2026-12-03",policy_end_date:"2027-12-02",
  third_party_start_date:"2026-12-03",third_party_end_date:"2027-12-02",
  policy_product:"Goods Carrying Vehicle Package",
  vehicle_class:"Goods Carrying Vehicle",
  vehicle_make:"Tata Motors",vehicle_model:"TATA LPK 909 EX",
  vehicle_fuel_type:"Diesel",vehicle_manufacturing_year:"2014",
  vehicle_capacity:"125",vehicle_chassis_number:"MAT12345678901234",
  vehicle_engine_number:"A123456789012345",
  vehicle_registration_status:"registered",vehicle_registration_number:"UK14CA0326",
  vehicle_rto_name:"RISHIKESH",idv:"430000",
  od_premium:"944",tp_premium:"27621",cpa_premium:"325",
};
const fields=Object.entries(base).map(([key,value])=>({key,value,
  ...(key==="vehicle_rto_name"?{evidence:"UIIC PDF vehicle Registration Authority: UK14 RISHIKESH INDIA"}:
    key==="cpa_premium"?{evidence:"UIIC PDF Compulsory PA for Owner Driver: 325.00 included in Gross TP(B)"}:{})}));
const input={parserId:"united_india_gcv_native_pdf",checksPassed:18,warnings:[],fields,
  commercialPremium:{od:944,tp:27621,net:28565,gst:1607,gross:30172}};
const eligible=x=>assessUiicGcvDirectConversion(x).eligible;
const altered=(key,value)=>({...input,fields:input.fields.map(f=>f.key===key?{...f,value}:f)});
test("original UK14 source with exact labelled authority, vehicle and printed premiums is admitted",()=>{
  assert.equal(assessUiicGcvDirectConversion(input).eligible,true);
});
test("UK14 source remains fail-closed on policy, registration, authority and vehicle drift",()=>{
  for(const [key,value] of [["policy_number","2230003126P113797728"],
    ["vehicle_registration_number","UK14CA0327"],["vehicle_model","TATA LPK 909 EX TIPPER / Diesel"],
    ["vehicle_make","MARUTI"],["vehicle_fuel_type","Petrol"],
    ["vehicle_manufacturing_year","2015"],["vehicle_capacity","126"],
    ["vehicle_chassis_number","MAT123"],["vehicle_engine_number","ABC123"],
    ["vehicle_rto_name","DEHRADUN"],["vehicle_registration_status","registration_pending"],
    ["cpa_premium","0"]]){
    assert.equal(eligible(altered(key,value)),false,key);
  }
  const wrongEvidence={...input,fields:input.fields.map(f=>f.key==="vehicle_rto_name"?{...f,evidence:"Native PDF policy schedule"}:f)};
  assert.equal(eligible(wrongEvidence),false);
  assert.equal(eligible({...input,checksPassed:17}),false);
  assert.equal(eligible({...input,warnings:["Review required: vehicle source"]}),false);
  assert.equal(eligible({...input,parserId:"united_india_gcv_punjab_split_gst_native_pdf"}),false);
  assert.equal(eligible({...input,commercialPremium:{...input.commercialPremium,gross:30000}}),false);
  assert.equal(eligible({...input,fields:[...fields,fields[0]]}),false);
});
