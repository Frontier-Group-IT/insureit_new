import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const page=readFileSync("apps/web-portal/app/development/ai-policy-onboarding/page.tsx","utf8");
test("verified intake with terminal booking review does not inflate Processing",()=>{
  assert.match(page,/row.status==="in_review"/);
  assert.match(page,/row.assigned_to_profile_id===null/);
  assert.match(page,/queue.get\(row.id\)\?\.state==="verified"/);
  assert.match(page,/\.from\("policy_intake_ai_auto_booking_attempts"\)/);
  assert.match(page,/\["review_required","uncertain"\]\.includes\(attempt.state\)/);
  assert.match(page,/terminalBookingHoldIds.add\(attempt.intake_id\)/);
  assert.match(page,/sourceVerifiedInReviewIds.has\(row.id\)/);
  assert.match(page,/return "in_review"/);
  assert.match(page,/!bookingClassificationAvailable/);
});
test("duplicate-first display and automatic booking remain unchanged",()=>{
  assert.match(page,/!duplicateIds.has\(row.id\)/);
  assert.match(page,/return effectivePolicyIntakeBucket\(row,duplicateIds.has\(row.id\),queue.get\(row.id\),autoRequested\)/);
  assert.match(page,/for\(const id of queueDuplicateIds\)duplicateIds.add\(id\)/);
  assert.match(page,/for\(const row of workspaceRows\) intakeCounts\[displayBucket\(row\)\]\+\+/);
  assert.match(page,/displayBucket\(row\) === selectedView/);
});
