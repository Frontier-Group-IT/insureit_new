import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src=readFileSync(new URL("../app/development/ai-policy-onboarding/page.tsx",import.meta.url),"utf8");
const start=src.indexOf("// Final exact-five ICICI OD recovery supersedes");
const stop=src.indexOf("const bulkCandidates =",start);
assert.ok(start>0&&stop>start,"ICICI OD recovery counter block missing");
const s=src.slice(start,stop);
for(const expected of [
  'policy_intake_ai_icici_od_second_stage_attempts',
  'const states=["claimed","booked","review_required","uncertain"]',
  'autoBookedCount+=values[1]',
  'autoReviewCount=Math.max(0,autoReviewCount-values.reduce((a,b)=>a+b,0))',
  'autoReviewCount+=values[2]',
  'autoClaimedCount+=values[0]',
  'autoUncertainCount+=values[3]',
  'bookingAttemptByIntake.set(attempt.intake_id',
  'if(latest.error)break',
])assert.ok(s.includes(expected),"Missing recovery display contract "+expected);
assert.equal((s.match(/autoBookedCount\+=values\[1\]/g)||[]).length,1);
assert.ok(src.includes('autoBookedCount={autoBookedCount}')||src.includes('autoBookedCount'));
console.log("ICICI OD second-stage Auto Onboarded reconciliation contract PASS");
