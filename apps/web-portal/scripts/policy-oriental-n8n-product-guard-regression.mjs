import assert from "node:assert/strict";
import test from "node:test";
import {orientalInsurance} from "../../../infra/n8n-local/parser-fixtures/oriental-gccv-product-guard.mjs";
const insurer="THE ORIENTAL INSURANCE COMPANY LIMITED";
test("Oriental Class D and two-wheeler cannot inherit legacy GCCV hardcoded fields",()=>{
 for(const [heading,expected] of [
  ["MISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE C","n8n_layout_untrained_oriental_misc_class_d_package"],
  ["MISCELLANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE B","n8n_layout_untrained_oriental_misc_class_d_package"],
  ["MOTORISED-TWO WHEELERS PACKAGE POLICY - ZONE B","n8n_layout_untrained_oriental_two_wheeler_package"],
  ["UNTRAINED POLICY","oriental_gccv_product_layout_mismatch"],
 ]) {
  const x=orientalInsurance(insurer+"\n"+heading+"\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE");
  assert.equal(x.ok,false);assert.equal(x.auto_finalize_allowed,false);
  assert.equal(x.error_code,expected);assert.deepEqual(x.fields,[]);
 }
});
test("wrong insurer is not accepted even with a GCCV product heading",()=>{
 const x=orientalInsurance("NOT ORIENTAL INSURANCE\nGCCV-PUBLIC CARRIERS OTHER THAN THREE WHEELERS PACKAGE");
 assert.equal(x.ok,false);assert.equal(x.error_code,"oriental_issuer_not_verified");
 assert.deepEqual(x.fields,[]);
});
test("exact Oriental GCCV heading continues to trained parser branch",()=>{
 const x=orientalInsurance(insurer+"\nGCCV-PUBLIC CARRIERS OTHER THAN THREE WHEELERS PACKAGE");
 assert.deepEqual(x,{matchedTrainedGccv:true});
});
