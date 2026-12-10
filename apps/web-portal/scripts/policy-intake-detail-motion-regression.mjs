import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const page = readFileSync(new URL("../app/policy-intakes/[id]/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/policy-intakes/[id]/policy-intake-detail-motion.module.css", import.meta.url), "utf8");
assert.ok(page.includes('import motion from "./policy-intake-detail-motion.module.css"'));
for(const required of ["motion.fetchedBadge", "motion.fetchedDot", "motion.sectionIcon", "motion.sectionNumber", "motion.pendingBadge", "motion.reviewStatusBadge"]) assert.ok(page.includes(required), required + " is missing from detail view");
for(const selector of [".fetchedBadge", ".fetchedDot::after", ".sectionIcon", ".sectionNumber", ".pendingBadge", ".reviewStatusBadge"]) assert.ok(css.includes(selector), selector + " missing");
for (const className of ["submitterDot","workflowBadge","rejectedBadge","reviewerBadge"]) {
  assert.ok(page.includes("motion." + className), className + " must be used in intake detail");
  assert.ok(css.includes("." + className), className + " CSS must be defined");
}
assert.ok(page.includes('Submitted by - <span className="inline-flex shrink-0 items-center gap-1">'), "Submitter stays on one line at the right of Source & Customer with its animated dot");
assert.ok(page.includes('tone === "red" ? motion.rejectedBadge'), "Rejected status must animate independently");
assert.ok(page.includes('tone === "blue" ? motion.workflowBadge'), "Workflow status must have continuous motion");
assert.ok(page.includes('motion.reviewerBadge'), "Reviewer label motion must not alter its text");
assert.match(css,/prefers-reduced-motion:\s*reduce/);
assert.match(css,/animation:\s*none !important/);
assert.match(page,/data\.ocr_status === "completed" \? motion\.fetchedBadge/);
assert.match(page,/motion-safe:animate-spin/);
assert.ok(page.includes("PolicyIntakeDocumentButton"),"Policy documents retained");
assert.ok(page.includes("PolicyIntakeHandoffButton"),"Onboarding retained");
assert.ok(page.includes("PolicyIntakeRejectButton"),"Rejection retained");
assert.ok(page.includes("PolicyIntakeResponseUpload"),"Response upload retained");
assert.doesNotMatch(page,/\.insert\(|\.update\(|\.delete\(|\.upsert\(/);
console.log("Automatic Policy Intake detail motion, reduced-motion handling and actions verified");
