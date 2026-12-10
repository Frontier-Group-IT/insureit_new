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
assert.match(page, /data-register-status="duplicate"/, "Duplicate must have distinct status treatment");
for (const hex of ["#FFF7E6","#F3D38A","#9A6700","#D89B00"]) {
  assert.ok(page.includes(hex), "Missing Duplicate badge color " + hex);
}
assert.equal((page.match(/<IntakeStatusBadge row=\\{row\\} \\/>/g) || []).length, 2, "Use consistent Duplicate badge on mobile and desktop");
assert.match(page, /<RegisterStatusPill tone=\\{statusTone\\(row\\)\\}>\\{statusLabel\\(row\\)\\}<\\/RegisterStatusPill>/, "Other status badges remain unchanged");
console.log("Policy Intake white background and amber Duplicate pill, status indicators and retry actions verified.");
