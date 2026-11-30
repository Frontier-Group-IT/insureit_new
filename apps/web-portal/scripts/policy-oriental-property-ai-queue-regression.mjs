import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const src=readFileSync(new URL("../lib/ai-policy-onboarding-queue-server.ts",import.meta.url),"utf8");
test("one-intake allowlist gates Oriental non-motor source review",()=>{
 const start=src.indexOf('if(intake.policy_type==="non_motor")');
 const end=src.indexOf('// Only Motor PDFs proceed to the strict independent booking assessment.',start);
 assert.ok(start>0&&end>start);
 const lane=src.slice(start,end);
 for(const text of [
  "INSUREIT_AI_NON_MOTOR_SOURCE_REVIEW_INTAKE_IDS",
  "allowed.has(item.intake_id)",
  "previewSemiAutoN8nExtraction(item.intake_id)",
  "n8n_oriental_property_canonical_handoff_required",
  "n8n_oriental_property_source_contract_invalid",
  'state:"exception"',
  'checks_passed:0,extraction_fingerprint:null',
  'exception_codes:["unsupported_layout"]',
  "return;",
 ])assert.ok(lane.includes(text),text);
 assert.doesNotMatch(lane,/onboardPolicy|convertVerifiedAiIntake|createNewCustomer|applySemiAutoN8nExtraction/);
});
test("other non-motor business lines still terminate before motor assessment",()=>{
 const gate=src.indexOf('if (intake.policy_type!==null && intake.policy_type!=="motor")');
 const extraction=src.indexOf("const extraction=await previewSemiAutoN8nExtraction(item.intake_id);",gate);
 assert.ok(gate>0&&extraction>gate);
 const end=src.indexOf("const values=new Map(",extraction);
 const code=src.slice(gate,end);
 assert.match(code,/state:"unsupported"/);
 assert.match(code,/return;/);
});
