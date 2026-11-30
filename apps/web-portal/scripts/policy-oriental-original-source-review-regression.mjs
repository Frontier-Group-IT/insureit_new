import assert from "node:assert/strict";
import {createRequire} from "node:module";
import test from "node:test";
const require=createRequire(import.meta.url);
const {parseOrientalSource}=require("../../../infra/n8n-local/parser-fixtures/oriental-original-source-review-parser.cjs");
const tw="THE ORIENTAL INSURANCE COMPANY LIMITED MOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE MOTORISED-TWO WHEELERS PACKAGE POLICY - ZONE B";
const property="THE ORIENTAL INSURANCE COMPANY LIMITED ORIENTAL BHARAT SOOKSHMA UDYAM SURAKSHA POLICY POLICY SCHEDULE";
test("Oriental source candidates are never auto-booking evidence",()=>{
 for(const text of [tw,property]){
   const r=parseOrientalSource(text);
   assert.ok(r);
   assert.equal(r.ok,false);
   assert.equal(r.validation_passed,false);
   assert.equal(r.review_required,true);
   assert.equal(r.auto_finalize_allowed,false);
   assert.equal(r.error_code,"source_review_required");
   assert.ok(r.failed_checks.length>=1);
   assert.equal(r.fields.some(f=>f.key==="policy_issuance_date"),false);
 }
});
test("motor and property remain disjoint, with exact product identities",()=>{
 assert.equal(parseOrientalSource(tw).parser_id,"oriental_two_wheeler_package_native_pdf");
 assert.equal(parseOrientalSource(property).parser_id,"oriental_bharat_sookshma_udyam_suraksha_native_pdf");
 assert.equal(parseOrientalSource("TATA AIG MOTOR PACKAGED POLICY"),null);
 assert.equal(parseOrientalSource("NEW INDIA COMMERCIAL VEHICLE"),null);
});
test("missing original GST component labels or source schedule cannot be accepted",()=>{
 const r=parseOrientalSource(tw+" B. LIABILITY TP TOTAL TOTAL PREMIUM ADD: CGST ADD: SGST STAMP DUTY TOTAL AMOUNT SCHEDULE OF PREMIUM");
 assert.equal(r.checks.printed_premium_labels_evidenced,false);
 assert.equal(r.ok,false);
 const p=parseOrientalSource(property+" TOTAL PREMIUM STAMP DUTY TOTAL AMOUNT 9184 0.50 10838");
 assert.equal(p.checks.printed_premium_components,false);
 assert.equal(p.ok,false);
});
