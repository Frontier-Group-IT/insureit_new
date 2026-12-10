import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const page = readFileSync(new URL("../components/policy-intake-workspace.tsx", import.meta.url), "utf8");
const tones = page.match(/const rowTones: Record<string, string> = \{([\s\S]*?)\n\};/)?.[1];
assert.ok(tones, "Policy Intake row tones present");
for (const state of ["processing", "ready_for_review", "in_review", "needs_attention", "completed", "rejected"]) {
  assert.ok(tones.includes(state + ': "bg-white hover:bg-[#FAFCFF]"'), state + " must use white row background");
}
assert.match(page, /<thead className="[^"]*bg-white/);
assert.match(page, /\$\{rowTones\[row\.status\] \?\? "bg-white hover:bg-\[#FAFCFF\]"\}/);
for (const token of ["RegisterStatusPill", "detailTone(row)", "PolicyIntakeOcrRetryButton", "statusTone(row)"]) {
  assert.ok(page.includes(token), "Must retain workflow status indicators: " + token);
}
console.log("Policy Intake white background, status indicators and retry actions verified.");
