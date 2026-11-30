import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {classifyShriramSourceReview as classify} from "../lib/policy-shriram-source-review.mjs";

const ids={intakeId:"11111111-1111-4111-8111-111111111111",documentId:"22222222-2222-4222-8222-222222222222",requestId:"33333333-3333-4333-8333-333333333333"};
const checks=[
 "insurer_product_verified","policy_number_verified","insured_name_verified",
 "coverage_dates_verified","printed_issuance_date_verified","vehicle_plate_verified",
 "vehicle_make_model_verified","vehicle_fuel_verified","vehicle_year_and_capacity_verified",
 "od_premium_printed","tp_premium_printed","net_od_tp_reconciled",
 "cgst_sgst_printed","gross_net_tax_reconciled","cpa_printed",
 "liability_components_reconciled","original_issue_source_non_blank",
 "product_not_liability_only",
];
const evidence="Shriram current PDF printed source; independent booking review required";
const field=(key,value)=>({key,label:key,value,confidence:null,page:null,evidence});
function payload(){
 const fields=[
   field("insurer_name","Shriram General Insurance Company Limited"),
   field("policy_product","Private Car Package"),
   field("policy_number","200100/31/2027/5432"),
   field("insured_name","TEST CUSTOMER"),
   field("policy_start_date","2026-11-25"),
   field("policy_end_date","2027-11-24"),
   field("vehicle_registration_number","HR30W3773"),
   field("vehicle_registration_status","registered"),
   field("vehicle_make","Maruti Suzuki"),
   field("vehicle_model","Brezza LXI S-CNG"),
   field("vehicle_class","Private Car"),
   field("vehicle_fuel_type","CNG"),
   field("vehicle_manufacturing_year","2023"),
   field("vehicle_capacity","1462"),
   field("od_premium","1200"),
   field("tp_premium","4000"),
   field("cpa_premium","300"),
 ];
 return {contract_version:"1",intake_id:ids.intakeId,document_id:ids.documentId,
  request_id:ids.requestId,parser_id:"shriram_private_car_package_review_native_pdf",
  parser_version:"source-review-1",extraction_method:"native_pdf_text",
  ok:false,validation_passed:false,review_required:true,auto_finalize_allowed:false,
  error_code:"source_issuance_date_unverified",issuance_verified:false,issue_source:null,
  checks:Object.fromEntries(checks.map(k=>[k,k!=="printed_issuance_date_verified"&&k!=="original_issue_source_non_blank"])),
  failed_checks:["printed_issuance_date_verified","original_issue_source_non_blank"],
  warnings:["Review required: printed_issuance_date_verified","Review required: original_issue_source_non_blank"],
  fields,
  premium_components:{od:1200,tp:4000,cpa:300,net:5200,gst:936,gross:6136,
   cgst:468,sgst:468,taxRegime:"CGST_SGST"},
 };
}
const HOLD="n8n_shriram_issuance_not_verified",BAD="n8n_shriram_source_contract_invalid";
test("complete Shriram source checks retain issuance-only hold",()=>{
 assert.equal(classify(payload(),ids),HOLD);
 const validator=readFileSync(new URL("../lib/policy-intake-n8n-validation.ts",import.meta.url),"utf8");
 assert.match(validator,/classifyShriramSourceReview\(value, ids\)/);
});
test("rejects identity spoof, invented issuance date and unauthorized booking flags",()=>{
 for(const x of [
   {...payload(),intake_id:"unknown"},
   {...payload(),request_id:"unknown"},
   {...payload(),ok:true},
   {...payload(),auto_finalize_allowed:true},
   {...payload(),issuance_verified:true},
   {...payload(),fields:[...payload().fields,field("policy_issuance_date","2026-11-25")]},
   {...payload(),failed_checks:[]},
   {...payload(),checks:{...payload().checks,liability_components_reconciled:false}},
 ])assert.equal(classify(x,ids),BAD);
});
test("rejects unbalanced net, GST, gross or contradictory source fields",()=>{
 for(const x of [
   {...payload(),premium_components:{...payload().premium_components,net:5100}},
   {...payload(),premium_components:{...payload().premium_components,cgst:500}},
   {...payload(),premium_components:{...payload().premium_components,gross:6200}},
   {...payload(),fields:payload().fields.map(f=>f.key==="od_premium"?{...f,value:"2500"}:f)},
   {...payload(),fields:payload().fields.map(f=>f.key==="vehicle_registration_status"?{...f,value:"unregistered"}:f)},
 ])assert.equal(classify(x,ids),BAD);
});
test("shared n8n commercial wrapper preserves safe Shriram source-only status",()=>{
 const js=readFileSync(new URL("../../../infra/n8n-local/parser-fixtures/commercial-review-response-with-class-d.js",import.meta.url),"utf8");
 const run=new Function("$input","$",js);
 const original=payload();
 const response=run({first:()=>({json:original})},name=>{
   assert.equal(name,"Validate Policy Intake Request");
   return {first:()=>({json:{intake_id:ids.intakeId,document_id:ids.documentId,request_id:ids.requestId}})};
 })[0].json;
 assert.equal(response.ok,false);
 assert.equal(response.error_code,"source_issuance_date_unverified");
 // wrapper does not forward issuance_verified/issue_source; website must not
 // accept their absence as affirmative cryptographic issuance evidence.
 assert.equal(response.issuance_verified,undefined);
 assert.equal(classify(response,ids),BAD);
});
