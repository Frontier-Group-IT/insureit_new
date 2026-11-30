import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const preview=readFileSync(new URL("../lib/policy-intake-semi-auto-n8n.ts",import.meta.url),"utf8");
const queue=readFileSync(new URL("../lib/ai-policy-onboarding-queue-server.ts",import.meta.url),"utf8");
test("printed zero-cc is a strict insurer-source hold, not a transient n8n outage",()=>{
  const set=preview.match(/const parserValidationCodes=new Set\(\[([\s\S]*?)\]\);/)?.[1]||"";
  assert.ok(set.includes('"n8n_uiic_printed_zero_cubic_capacity_review"'));
  assert.match(preview,/code==="n8n_uiic_printed_zero_cubic_capacity_review"[\s\S]{0,250}insurer-corrected certificate/);
  assert.match(preview,/do not substitute GVW or auto-book/);
  assert.match(queue,/const validationFailed=untrained&&!layoutNeedsTraining/);
  assert.match(queue,/state:layoutNeedsTraining\?"unsupported":validationFailed\|\|retryExhausted\?"exception"/);
});
test("Shriram missing issuance date stays a source-review exception",()=>{
  assert.ok(preview.includes('"n8n_shriram_issuance_not_verified"'));
  assert.match(preview,/code==="n8n_shriram_issuance_not_verified"[\s\S]{0,240}do not substitute policy start date/);
});
test("network HTTP errors remain separately retryable with bounded backoff",()=>{
  assert.match(queue,/const retryExhausted=!untrained && attemptCount>=12/);
  assert.match(queue,/last_error_code:untrained\?safeDiagnostic:retryExhausted/);
  assert.ok(!preview.includes('"n8n_bridge_http_failure_502","n8n_uiic_printed_zero_cubic_capacity_review"'));
});
