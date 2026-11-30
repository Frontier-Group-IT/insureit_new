import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {assessUiicGcvDirectConversion} from "../lib/policy-commercial-direct-eligibility.ts";
const parser="united_india_gcv_haryana_mahindra_split_gst_native_pdf";
const field=(key,value,evidence="Native PDF policy schedule")=>({key,label:key,value:String(value),confidence:null,page:null,evidence});
const fixture=()=>({
  parserId:parser,checksPassed:18,warnings:[],
  commercialPremium:{od:1000,tp:2000,net:3000,gst:540,gross:3540},
  fields:[
    field("insurer_name","United India Insurance Company Limited"),
    field("policy_number","123456789P123456789"),
    field("insured_name","Synthetic Insured Example"),
    field("policy_product","Goods Carrying Vehicle Package"),
    field("policy_issuance_date","2026-11-25"),
    field("policy_start_date","2026-11-26"),
    field("policy_end_date","2027-11-25"),
    field("third_party_start_date","2026-11-26"),
    field("third_party_end_date","2027-11-25"),
    field("vehicle_class","Goods Carrying Vehicle"),
    field("vehicle_make","Mahindra","UIIC PDF MAHINDRA & MAHINDRA LIMITED canonical manufacturer"),
    field("vehicle_model","BOL MAXX PUP CITY 1.3 LXD"),
    field("vehicle_fuel_type","Diesel"),
    field("vehicle_manufacturing_year","2024"),
    field("vehicle_capacity","2523"),
    field("vehicle_chassis_number","MA1ABCDEFGHIJKLMNO"),
    field("vehicle_engine_number","TUR12345678"),
    field("vehicle_registration_number","HR38AB1234"),
    field("vehicle_registration_status","registered"),
    field("vehicle_rto_name","FARIDABAD","UIIC PDF vehicle Registration Authority: HR38 FARIDABAD INDIA"),
    field("vehicle_rto_state","Haryana","UIIC PDF current HR registered plate prefix"),
    field("idv","500000"),
    field("od_premium","1000"),
    field("tp_premium","2000"),
    field("cpa_premium","325","UIIC PDF Compulsory PA for Owner Driver: 325.00 included in Gross TP(B)"),
  ],
});
test("original Haryana split-GST must dispatch to source-verified United India GCV path",()=>{
 const src=readFileSync(new URL("../app/development/ai-policy-onboarding/actions.ts",import.meta.url),"utf8");
 const assignment=src.match(/const uiic=\[([^\]]+)\]\.includes\(extracted\.preview\.parserId\)/);
 assert.ok(assignment,"missing UIIC dispatch");
 const ids=[...assignment[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(ids,[
 "united_india_gcv_native_pdf",
 "united_india_gcv_punjab_split_gst_native_pdf",
 "united_india_gcv_haryana_mahindra_split_gst_native_pdf",
 ]);
 const idx=src.indexOf("}else if(uiic){");
 assert.ok(idx>0);
 assert.ok(src.indexOf("assessUiicGcvDirectConversion(",idx)>idx);
 assert.ok(src.indexOf("mapVerifiedUiicGcvCommercialPremium(",idx)>idx);
});
test("Haryana source preflight accepts complete synthetically certified identity",()=>{
 const good=assessUiicGcvDirectConversion(fixture());
 assert.deepEqual(good,{eligible:true,reason:""});
});
test("source preflight stays fail closed for altered registration, RTO, chassis and CPA",()=>{
 for(const change of [
   f=>f.fields.find(x=>x.key==="vehicle_rto_name").evidence="Unverified guess",
   f=>f.fields.find(x=>x.key==="vehicle_rto_state").value="Delhi",
   f=>f.fields.find(x=>x.key==="vehicle_registration_number").value="DL38AB1234",
   f=>f.fields.find(x=>x.key==="vehicle_chassis_number").value="MISSING",
   f=>f.fields.find(x=>x.key==="cpa_premium").evidence="Estimated",
   f=>f.commercialPremium.gross=9999,
   f=>f.warnings.push("Review required"),
   f=>f.checksPassed=17,
 ]){
  const x=fixture();change(x);assert.equal(assessUiicGcvDirectConversion(x).eligible,false);
 }
});
