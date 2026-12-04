import test from "node:test";
import assert from "node:assert/strict";
import { selectVerifiedN8nInsuredDraftIdentity } from "../../../apps/web-portal/lib/policy-n8n-onboarding-insured.ts";

const parser="united_india_motorcycle_tp_native_pdf";
const source={key:"insured_name",value:"MR EXAMPLE SINGH",evidence:"UIIC original insured name",page:null};
test("only the original UIIC motorcycle policy label yields a verified insured draft identity",()=>{
 const verified=selectVerifiedN8nInsuredDraftIdentity([source],null,parser);
 assert.deepEqual(verified,{name:"MR EXAMPLE SINGH",matchedCustomerId:null,needsManualReview:true,source:"verified_pdf"});
 for(const changed of [
  {...source,evidence:"Native PDF policy schedule"},
  {...source,evidence:"UIIC original insured name (guessed)"},
  {...source,page:1},
  {...source,value:"N/A"},
 ]){
  const result=selectVerifiedN8nInsuredDraftIdentity([changed],null,parser);
  assert.equal(result.name,"");
  assert.equal(result.matchedCustomerId,null);
 }
});
test("UIIC PDF source never overrides mismatched customer master or auto-links by name",()=>{
 const matching=selectVerifiedN8nInsuredDraftIdentity([source],{id:"customer-1",name:"MR EXAMPLE SINGH"},parser);
 assert.equal(matching.matchedCustomerId,"customer-1");
 const conflict=selectVerifiedN8nInsuredDraftIdentity([source],{id:"customer-1",name:"MR OTHER PERSON"},parser);
 assert.equal(conflict.source,"conflict");
 assert.equal(conflict.matchedCustomerId,null);
 assert.equal(conflict.needsManualReview,true);
});
test("an unrelated parser cannot reuse the UIIC motorcycle insured evidence",()=>{
 for(const parserId of ["united_india_private_car_bundled_native_pdf","hdfc_ergo_two_wheeler_tp_native_pdf","liberty_two_wheeler_tp_native_pdf"]){
   const result=selectVerifiedN8nInsuredDraftIdentity([source],null,parserId);
   assert.equal(result.name,"");
   assert.equal(result.matchedCustomerId,null);
 }
});
