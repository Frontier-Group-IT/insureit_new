import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
import test from "node:test";

const root=path.dirname(fileURLToPath(import.meta.url));
const js=readFileSync(path.resolve(root,"../../../infra/n8n-local/parser-fixtures/commercial-review-response-code-node.js"),"utf8");
const execute=new Function("$input","$",js);
const ids={intake_id:"00000000-0000-4000-8000-000000000001",document_id:"00000000-0000-4000-8000-000000000002",request_id:"00000000-0000-4000-8000-000000000003"};
const known=["united_india_gcv_native_pdf","united_india_gcv_punjab_split_gst_native_pdf","united_india_gcv_haryana_mahindra_split_gst_native_pdf"];
function fixture(parser_id){return{parser_id,parser_version:"non-tata-cv-v2",ok:true,validation_passed:true,review_required:true,auto_finalize_allowed:false,checks:Object.fromEntries(Array.from({length:18},(_,i)=>["source_check_"+i,true])),fields:[],warnings:[],premium_components:{}};}
function respond(result){
 const data=execute({first:()=>({json:result})},name=>{assert.equal(name,"Validate Policy Intake Request");return{first:()=>({json:ids})};});
 return data[0].json;
}
test("preserve exact trained UIIC parser identity for all three 18-check profiles",()=>{
 for(const id of known){const response=respond(fixture(id));assert.equal(response.parser_id,id);assert.equal(response.ok,true);assert.equal(Object.keys(response.checks).length,18);}
});
test("do not promote unknown, falsely verified or partially validated parsers",()=>{
 const unknown=respond(fixture("untrained_insurer_product"));
 assert.equal(unknown.ok,false);
 assert.equal(unknown.parser_id,"non_tata_unrecognized_native_pdf");
 const badFlag=fixture(known[2]);badFlag.auto_finalize_allowed=true;
 assert.equal(respond(badFlag).ok,false);
 const partial=fixture(known[2]);partial.checks.source_check_5=false;
 const check=respond(partial);
 assert.equal(check.ok,false);
 assert.ok(check.failed_checks.includes("source_check_5"));
});
