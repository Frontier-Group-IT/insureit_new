import test from "node:test";
import assert from "node:assert/strict";
import { classifyUiicPrintedZeroCcHold as classify } from "../lib/policy-uiic-printed-zero-cc-hold.mjs";

const codes=["year_and_capacity_certified","printed_zero_cubic_capacity_review"];
const valid={
 parserId:"united_india_gcv_native_pdf",
 primaryFailedChecks:[],
 parserOk:false,
 failedChecks:codes,
 warnings:codes.map(x=>"Review required: "+x),
 fields:[{key:"vehicle_engine_number",value:"SYNTHETIC_ENGINE"},
         {key:"vehicle_fuel_type",value:"Diesel"}],
};
test("reported 0cc must remain distinct review-only error",()=>{
 assert.equal(classify(valid),"n8n_uiic_printed_zero_cubic_capacity_review");
});
test("untrained insurer / irrelevant source / other failed primary check cannot impersonate 0cc",()=>{
 for(const override of [
   {parserId:"oriental_gccv_native_pdf"},
   {parserId:"united_india_gcv_haryana_mahindra_split_gst_native_pdf"},
   {parserOk:true},
   {primaryFailedChecks:["vehicle_identification_verified"]},
   {failedChecks:["printed_zero_cubic_capacity_review"]},
   {failedChecks:["year_and_capacity_certified"]},
   {failedChecks:[...codes,"gross_net_tax_reconciled"]},
   {warnings:["Review required: unrelated_check",...valid.warnings]},
   {fields:[...valid.fields,{key:"vehicle_capacity",value:"5000"}]},
 ]) assert.equal(classify({...valid,...override}),null);
});
test("missing/malformed response fails closed and does not expose raw evidence",()=>{
 for(const value of [null,{}, { ...valid, fields:null },
  {...valid,warnings:null},{...valid,failedChecks:null}])
  assert.equal(classify(value||{}),null);
});
