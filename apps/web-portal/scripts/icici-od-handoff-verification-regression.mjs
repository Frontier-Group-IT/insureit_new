import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source=readFileSync(new URL("../app/policy-intakes/handoff-actions.ts",import.meta.url),"utf8");
const start=source.indexOf("const verifiedIcici3005=");
const end=source.indexOf("const certifiedDigitNew=",start);
assert.ok(start>=0&&end>start,"verified ICICI eligibility block exists");
const gate=source.slice(start,end);
for(const parser of ["icici_3005_n8n_native_pdf","icici_3005_od_n8n_native_pdf"])
  assert.ok(gate.includes('"'+parser+'"'),"both trained ICICI parser IDs retain verified state");
for(const guard of [
  "hasVerifiedN8nParserEvidence(verified.parserId,verified.checksPassed,verified.warnings)",
  "Boolean(verified.premium)",
  '"policy_number"','"insured_name"','"vehicle_chassis_number"',
  '"vehicle_engine_number"','"policy_issuance_date"',
  '"policy_start_date"','"policy_end_date"',
  'policyDateDecision(verified.fields.find(',
  '==="allowed"',
]) assert.ok(gate.includes(guard),"missing ICICI source/premium/date gate: "+guard);
const after=source.slice(end,source.indexOf("const specificMissingYear=",end));
assert.match(after,/verifiedIcici3005\|\|tata18Ready/);
assert.match(source,/state:eligibleForVerifiedConversion\?"verified":"exception"/);
assert.match(source,/exception_codes:eligibleForVerifiedConversion\?\[\]/);
assert.doesNotMatch(gate,/\.insert\(|\.update\(|\.upsert\(|\.delete\(/);
console.log("ICICI standard and OD 13/13 source-certified handoff, issue date and queue-state protections PASS");
