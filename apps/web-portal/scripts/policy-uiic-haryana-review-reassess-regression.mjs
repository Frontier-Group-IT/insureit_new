import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const actions=readFileSync(new URL("../app/development/ai-policy-onboarding/actions.ts",import.meta.url),"utf8");
const ui=readFileSync(new URL("../components/development/semi-auto-policy-workspace.tsx",import.meta.url),"utf8");
const page=readFileSync(new URL("../app/development/ai-policy-onboarding/page.tsx",import.meta.url),"utf8");
const getBody=()=>actions.slice(actions.indexOf("export async function reassessVerifiedUiicHaryanaReview("),actions.indexOf("export async function bookSemiAutoIntake("));
test("single UIIC reassessment action requires prior review ledger, exact parser/source and current document",()=>{
 const s=getBody();
 assert.ok(s.length>1000);
 for(const snippet of [
  'await requireDevelopmentPolicyOperator(id)',
  'if(confirmed!==true)',
  'q.parser_id!=="united_india_gcv_haryana_mahindra_split_gst_native_pdf"',
  'q.checks_passed!==18',
  'l.state!=="review_required"',
  'l.failure_code!=="commercial_evidence_review"',
  'q.document_id!==doc.id',
  'l.extraction_fingerprint!==q.extraction_fingerprint',
  'linkedResult.data?.length',
  'loadPolicyIntakeDuplicateMatches(admin,[intake])',
  'return convertVerifiedAiIntake(id,true)',
 ])assert.ok(s.includes(snippet),snippet);
});
test("single UI action is absent for uncertain, claimed and untrained layouts",()=>{
 const start=ui.indexOf("function canReassessVerifiedUiicHaryana(");
 const end=ui.indexOf("function canRetryReviewHeldPolicy(",start);
 assert.ok(start>0&&end>start);
 const code=ui.slice(start,end);
 for(const term of [
  'row.ai_state==="verified"',
  'row.ai_source_verified===true',
  'row.ai_parser_id==="united_india_gcv_haryana_mahindra_split_gst_native_pdf"',
  'row.ai_booking_state==="review_required"',
  'row.ai_booking_failure_code==="commercial_evidence_review"',
  '(row.ai_exceptions?.length??0)===0',
 ])assert.ok(code.includes(term));
 assert.ok(!code.includes('row.ai_booking_state==="uncertain"'));
 assert.ok(ui.includes('reassessVerifiedUiicHaryanaReview(row.id,true)'));
 assert.ok(page.includes('ai_parser_id: queue.get(row.id)?.parser_id ?? null'));
});
test("reassessment uses explicit confirmation and old immutable ledger is not reset",()=>{
 const s=getBody();
 assert.ok(!/\.update\(\{[\s\S]*?\}\)/.test(s));
 assert.match(ui,/Reassess previously held Haryana policy\?/);
 assert.match(ui,/previous ledger is not erased/);
 assert.match(s,/return convertVerifiedAiIntake\(id,true\)/);
});
