import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { classifyOrientalTwoWheelerReview as classify } from "../lib/policy-oriental-two-wheeler-source-review.mjs";

const ids={
 intakeId:"11111111-1111-4111-8111-111111111111",
 documentId:"22222222-2222-4222-8222-222222222222",
 requestId:"33333333-3333-4333-8333-333333333333",
};
const required=[
 "issuer_evidenced","product_evidenced","policy_number_evidenced",
 "coverage_period_evidenced","vehicle_registration_evidenced",
 "engine_chassis_evidenced","manufacturer_model_evidenced",
 "vehicle_year_fuel_capacity_evidenced","idv_evidenced",
 "premium_line_items_evidenced","printed_premium_labels_evidenced",
 "od_tp_reconciled","tax_components_reconciled",
 "pa_liability_itemized","source_policy_schedule_present",
];
const sourceEvidence="Original PDF text; signature date requires independent PDF CMS validation";
const field=(key,value)=>({key,label:key,value,confidence:null,page:null,evidence:sourceEvidence});
function fixture(){
 return {
  contract_version:"1",intake_id:ids.intakeId,document_id:ids.documentId,
  request_id:ids.requestId,parser_id:"oriental_two_wheeler_package_native_pdf",
  parser_version:"original-source-review-v1",extraction_method:"native_pdf_text",
  ok:false,validation_passed:false,review_required:true,auto_finalize_allowed:false,
  error_code:"n8n_layout_untrained_oriental_two_wheeler_package",
  checks:Object.fromEntries(required.map(k=>[k,true])),
  failed_checks:["canonical_product_handoff_not_enabled"],
  warnings:["Review required: canonical_product_handoff_not_enabled"],
  fields:[
    field("insurer_name","The Oriental Insurance Company Limited"),
    field("policy_product","Two Wheeler Package"),
    field("policy_number","123456/31/2027/9999"),
    field("insured_name","TEST INSURED"),
    field("policy_start_date","2026-11-28"),field("policy_end_date","2027-11-27"),
    field("vehicle_registration_number","HR30W3773"),
    field("vehicle_registration_status","registered"),
    field("vehicle_engine_number","ENG000123456"),
    field("vehicle_chassis_number","MD2ABC123456789012"),
    field("vehicle_make","BAJAJ"),field("vehicle_model","PULSAR 150"),
    field("vehicle_class","Two Wheeler"),field("vehicle_fuel_type","PETROL"),
    field("vehicle_manufacturing_year","2020"),
    field("vehicle_capacity","150"),field("idv","80000"),
  ],
  premium_components:{
    od:1000,tp:2000,net:3000,cgst:270,sgst:270,gross:3540,
    stampDuty:0.5,cpa:300,passengerPa:100,rsa:50,
  },
 };
}
const HOLD="n8n_oriental_two_wheeler_canonical_handoff_required";
const BAD="n8n_oriental_two_wheeler_source_contract_invalid";
test("complete source review remains a booking hold, never an ok response",()=>{
 assert.equal(classify(fixture(),ids),HOLD);
 const responseSource=readFileSync(new URL("../lib/policy-intake-n8n-validation.ts",import.meta.url),"utf8");
 assert.match(responseSource,/classifyOrientalTwoWheelerReview\(value, ids\)/);
 const route=readFileSync(new URL("../lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
 assert.match(route,/knownUntrained==="n8n_layout_untrained_oriental_two_wheeler_package"\)\s*return null/);
});
test("rejects spoofed identity, success flags, missing original fields and unverified date",()=>{
 for(const payload of [
   {...fixture(),request_id:"bad"},
   {...fixture(),document_id:"bad"},
   {...fixture(),ok:true},
   {...fixture(),auto_finalize_allowed:true},
   {...fixture(),checks:{...fixture().checks,od_tp_reconciled:false}},
   {...fixture(),failed_checks:[]},
   {...fixture(),warnings:[]},
   {...fixture(),fields:[...fixture().fields,field("policy_issuance_date","2026-11-28")]},
   {...fixture(),fields:fixture().fields.filter(f=>f.key!=="vehicle_engine_number")},
 ]) assert.equal(classify(payload,ids),BAD);
});
test("rejects premium tampering and vehicle evidence gaps",()=>{
 for(const payload of [
   {...fixture(),premium_components:{...fixture().premium_components,gross:3600}},
   {...fixture(),premium_components:{...fixture().premium_components,tp:1900}},
   {...fixture(),premium_components:{...fixture().premium_components,stampDuty:3}},
   {...fixture(),fields:fixture().fields.map(f=>f.key==="vehicle_capacity"?{...f,value:"0"}:f)},
   {...fixture(),fields:fixture().fields.map(f=>f.key==="vehicle_registration_status"?{...f,value:"unregistered"}:f)},
 ])assert.equal(classify(payload,ids),BAD);
});

test("n8n response wrapper and website independently agree on review-only response",()=>{
 const js=readFileSync(new URL("../../../infra/n8n-local/parser-fixtures/commercial-review-response-with-class-d.js",import.meta.url),"utf8");
 const execute=new Function("$input","$",js);
 const payload=fixture();
 const wrapped=execute({first:()=>({json:payload})},name=>{
   assert.equal(name,"Validate Policy Intake Request");
   return {first:()=>({json:{
     intake_id:ids.intakeId,document_id:ids.documentId,request_id:ids.requestId,
   }})};
 })[0].json;
 assert.equal(wrapped.ok,false);
 assert.equal(wrapped.auto_finalize_allowed,false);
 assert.equal(wrapped.error_code,"n8n_layout_untrained_oriental_two_wheeler_package");
 assert.equal(classify(wrapped,ids),HOLD);
 const forged=execute({first:()=>({json:{...payload,ok:true,validation_passed:true,warnings:[]}})},()=>({first:()=>({json:{
   intake_id:ids.intakeId,document_id:ids.documentId,request_id:ids.requestId,
 }})}))[0].json;
 assert.equal(forged.ok,false);
 assert.equal(classify(forged,ids),BAD);
});

test("two-wheeler canonical candidate separates OD RSA add-on and CPA once",async()=>{
 const {mapOrientalTwoWheelerReviewPremium:map}=await import("../lib/policy-oriental-two-wheeler-source-review.mjs");
 const x=fixture();
 const allocation=map(x,ids);
 assert.deepEqual(allocation,{
   od:"950",addOnPremium:"50",tp:"1700",cpa:"300",cpaOpted:"Yes",
 });
 assert.equal(Object.values(allocation).slice(0,4).reduce((sum,v)=>sum+Number(v),0),3000);
 assert.throws(()=>map({...x,request_id:"spoof"},ids),/oriental_two_wheeler_source_not_certified/);
 assert.throws(()=>map({...x,premium_components:{...x.premium_components,gross:3500}},ids),
   /oriental_two_wheeler_source_not_certified/);
 assert.throws(()=>map({...x,auto_finalize_allowed:true},ids),
   /oriental_two_wheeler_source_not_certified/);
});
