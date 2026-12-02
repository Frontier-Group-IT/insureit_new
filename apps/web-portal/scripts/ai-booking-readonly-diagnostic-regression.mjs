import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const src=relative=>readFileSync(new URL("../"+relative,import.meta.url),"utf8");
const actions=src("app/development/ai-policy-onboarding/actions.ts");
const engine=src("lib/policy-onboarding-engine.ts");
const ui=src("components/development/semi-auto-policy-workspace.tsx");
const start=actions.indexOf("export async function diagnoseAiCanonicalBooking(");
const end=actions.indexOf("/**\n * Explicit one-step conversion for a verified n8n Intake.",start);
assert.ok(start>=0 && end>start,"diagnostic action must remain distinct from booking");
const diagnostic=actions.slice(start,end);
assert.match(diagnostic,/await requireDevelopmentPolicyOperator\(id\)/);
assert.match(diagnostic,/inspectCanonicalPolicyPayloadFields\(payload\)/);
assert.match(diagnostic,/policy_intake_ai_auto_booking_attempts/);
assert.match(diagnostic,/policy_intake_onboarding_drafts/);
assert.match(diagnostic,/resolveRmName\(/);
assert.match(diagnostic,/return \{ok:true,ready:false,issues\}/);
for(const forbidden of [
  /\.insert\(/, /\.update\(/, /\.upsert\(/, /\.delete\(/, /\.rpc\(/,
  /onboardPolicy\(/, /prepareVerifiedN8nIntakeHandoff\(/,
  /reparseAndReplaceAiPolicyIntakeDraft\(/, /claim_ai_auto_booking/,
]) assert.doesNotMatch(diagnostic,forbidden,"read-only diagnostic must not mutate policy state");
assert.match(engine,/export function inspectCanonicalPolicyPayloadFields\(/);
assert.match(engine,/const validationError = validatePayload\(payload\)/);
assert.match(ui,/diagnoseAiCanonicalBooking\(exceptionRow\.id\)/);
assert.match(ui,/Diagnose booking/);
assert.match(ui,/No booking or retry/);
console.log("canonical booking diagnostics authorize, inspect and never write: PASS");
