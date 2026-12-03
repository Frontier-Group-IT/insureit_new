import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const actions=readFileSync(new URL("../app/development/ai-policy-onboarding/actions.ts",import.meta.url),"utf8");
const start=actions.indexOf("export async function diagnoseAiCanonicalBooking(");
const end=actions.indexOf("/**\n * Explicit one-step conversion for a verified n8n Intake.",start);
assert.ok(start>=0&&end>start);
const body=actions.slice(start,end);
assert.match(body,/await requireDevelopmentPolicyOperator\(id\)/);
assert.match(body,/findPolicyOnboardingBusinessConflict\(\{payload\}\)/);
assert.match(body,/policy_intake_documents/);
assert.match(body,/currentPdf\.id/);
assert.match(body,/intake\.status!=="in_review"/);
assert.match(body,/inspected\+=rows\.length/);
assert.match(body,/PAGE=200,LIMIT=2000/);
assert.match(body,/if\(failed\|\|!complete\)/);
assert.match(body,/if\(exact>1\)/);
assert.match(body,/if\(exact===1\)/);
assert.match(body,/No exact insured-name-and-mobile customer exists/);
assert.match(body,/labels\[conflict\.type\]/);
assert.doesNotMatch(body,/conflict\.message|conflict\.existingPolicyNo/);
assert.doesNotMatch(body,/issues\.push\(issue\([^\n]*company_name/);
assert.doesNotMatch(body,/issues\.push\(issue\([^\n]*phoneNo/);
for(const forbidden of [
 /\.insert\(/,/\.update\(/,/\.upsert\(/,/\.delete\(/,/\.rpc\(/,
 /onboardPolicy\(/,/claim_ai_auto_booking/,/prepareVerifiedN8nIntakeHandoff\(/,
 /previewSemiAutoN8nExtraction\(/,/reparseAndReplaceAiPolicyIntakeDraft\(/
])assert.doesNotMatch(body,forbidden);
console.log("native booking deep preflight: PDF, exact customer, coverage; no writes: PASS");
