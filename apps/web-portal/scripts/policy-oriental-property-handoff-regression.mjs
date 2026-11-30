import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {classifyOrientalPropertyReview as classify} from "../lib/policy-oriental-property-source-review.mjs";

const ids={intakeId:"11111111-1111-4111-8111-111111111111",
 documentId:"22222222-2222-4222-8222-222222222222",
 requestId:"33333333-3333-4333-8333-333333333333"};
const checks=[
 "issuer_evidenced","product_evidenced","policy_number_evidenced",
 "coverage_period_evidenced","insured_name_evidenced","sum_insured_evidenced",
 "property_risk_evidenced","printed_premium_components",
 "tax_components_reconciled","stamp_disposition_evidenced",
 "stock_schedule_evidenced","source_policy_schedule_present",
];
const evidence="Original PDF text; signature date requires independent PDF CMS validation";
const field=(key,value)=>({key,label:key,value,confidence:null,page:null,evidence});
function source(){
 return {contract_version:"1",intake_id:ids.intakeId,document_id:ids.documentId,
  request_id:ids.requestId,
  parser_id:"oriental_bharat_sookshma_udyam_suraksha_native_pdf",
  parser_version:"original-source-review-v1",extraction_method:"native_pdf_text",
  ok:false,validation_passed:false,review_required:true,auto_finalize_allowed:false,
  error_code:"n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha",
  checks:Object.fromEntries(checks.map(k=>[k,true])),
  failed_checks:["canonical_product_handoff_not_enabled"],
  warnings:["Review required: canonical_product_handoff_not_enabled"],
  fields:[
    field("insurer_name","The Oriental Insurance Company Limited"),
    field("policy_product","Bharat Sookshma Udyam Suraksha"),
    field("policy_number","123456/31/2027/5678"),
    field("insured_name","TEST INSURED BUSINESS"),
    field("policy_start_date","2026-11-27"),
    field("policy_end_date","2027-11-26"),
    field("sum_insured","1500000"),
    field("risk_location_type","Insured premises"),
  ],
  premium_components:{net:9184,stampDuty:0.5,gross:10838,sgst:827,cgst:827},
 };
}
const HOLD="n8n_oriental_property_canonical_handoff_required";
const BAD="n8n_oriental_property_source_contract_invalid";
test("property source is validated, but remains non-motor canonical hold",()=>{
 assert.equal(classify(source(),ids),HOLD);
 const src=readFileSync(new URL("../lib/policy-intake-n8n-validation.ts",import.meta.url),"utf8");
 assert.match(src,/classifyOrientalPropertyReview\(value, ids\)/);
 const route=readFileSync(new URL("../lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
 assert.match(route,/knownUntrained==="n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha"\)\s*return null/);
});
test("bad source identity, date and GST cannot promote property policy",()=>{
 for(const x of [
   {...source(),intake_id:"bad"},
   {...source(),document_id:"bad"},
   {...source(),ok:true},
   {...source(),auto_finalize_allowed:true},
   {...source(),checks:{...source().checks,stock_schedule_evidenced:false}},
   {...source(),fields:[...source().fields,field("policy_issuance_date","2026-11-27")]},
   {...source(),fields:source().fields.map(f=>f.key==="sum_insured"?{...f,value:"0"}:f)},
   {...source(),premium_components:{...source().premium_components,gross:10000}},
   {...source(),premium_components:{...source().premium_components,stampDuty:5}},
 ])assert.equal(classify(x,ids),BAD);
});
test("n8n wrapper and website independently enforce property review",()=>{
 const code=readFileSync(new URL("../../../infra/n8n-local/parser-fixtures/commercial-review-response-with-class-d.js",import.meta.url),"utf8");
 const exec=new Function("$input","$",code);
 const wrapped=exec({first:()=>({json:source()})},name=>{
   assert.equal(name,"Validate Policy Intake Request");
   return {first:()=>({json:{intake_id:ids.intakeId,document_id:ids.documentId,request_id:ids.requestId}})};
 })[0].json;
 assert.equal(wrapped.ok,false);
 assert.equal(wrapped.validation_passed,false);
 assert.equal(wrapped.auto_finalize_allowed,false);
 assert.equal(classify(wrapped,ids),HOLD);
});
