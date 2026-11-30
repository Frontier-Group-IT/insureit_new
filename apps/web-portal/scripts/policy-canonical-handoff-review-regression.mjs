import assert from "node:assert/strict";
import test from "node:test";
import {classifyCanonicalHandoffReview as classify} from "../lib/policy-canonical-handoff-review.mjs";

test("source-owned handoff diagnostics are stable, PII-free and never book",()=>{
 const cases=[
  ["The n8n extraction changed after review. Run n8n again and check the new fields before continuing.","canonical_handoff_pdf_changed"],
  ["This commercial PDF is not eligible for direct verified handoff; check its insurer-specific evidence before booking.","canonical_handoff_insurer_evidence"],
  ["The validated n8n premium breakdown is missing.","canonical_handoff_premium_missing"],
  ["n8n validation warnings must be resolved before creating an onboarding draft.","canonical_handoff_source_warnings"],
  ["Development policy handoff requires authorized IT/Admin access.","canonical_handoff_operator_scope"],
  ["The signing-date proposal or saved draft changed. Review the current PDF and confirm again.","canonical_handoff_signing_evidence_changed"],
 ];
 for(const [message,code] of cases){
  assert.equal(classify({field:"Canonical Intake handoff",message}),code);
  assert.match(code,/^canonical_handoff_[a-z_]+$/);
 }
});
test("do not classify unverified, user-specific or unrelated failure strings",()=>{
 for(const issue of [
  {field:"Customer identity",message:"The n8n extraction changed after review. Run n8n again and check the new fields before continuing."},
  {field:"Canonical Intake handoff",message:"Policy 123 customer not matched"},
  {field:"Canonical Intake handoff",message:"n8n validation warnings must be resolved before creating an onboarding draft. customer@example.invalid"},
  {field:"Canonical Intake handoff",message:""},
  null,
 ]) assert.equal(classify(issue),null);
});
