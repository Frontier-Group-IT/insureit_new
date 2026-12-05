import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync("supabase/migrations/20261205004200_uiic_lpk909_syntax_one_case_retry.sql","utf8");
test("single source-specific failed execution 4450, published corrected syntax, no booking retry",()=>{
 for(const x of [
 "PIR-261204-37BCA2","43c8ded8-6f79-4f4d-a496-b1b0d908987b",
 "23fc727d-cc0f-4ce1-8e10-2aa346fda0f2","4450",
 "7f56a911-6386-4041-9826-6e4d0191fc3e",
 "n8n_unavailable","source_pdf_review",
 "policy_intake_ai_uiic_lpk909_model_reparse_audit",
 "policy_intake_ai_uiic_lpk909_source_replay_audit",
 "policy_intake_ai_duplicate_match_evidence",
 "policy_no_normalized='2230003126P113797727'",
 "FOR UPDATE OF i,q","state='pending'",
 "GET DIAGNOSTICS changed=ROW_COUNT",
 "uiic_lpk909_syntax_retry_compare_and_swap_failed"])
 assert.ok(sql.includes(x),x);
 assert.ok(sql.includes("CREATE TABLE public.policy_intake_ai_uiic_lpk909_syntax_retry_audit"));
 assert.ok(sql.includes("ENABLE ROW LEVEL SECURITY"));
 assert.ok(sql.includes("REVOKE ALL ON public.policy_intake_ai_uiic_lpk909_syntax_retry_audit FROM PUBLIC,anon,authenticated"));
 assert.ok(!/\bDELETE FROM\b|\bUPDATE public\.policy_intake_ai_auto_booking_attempts\b|\bUPDATE public\.policies\b|\bTRUNCATE\b/i.test(sql));
});
test("later duplicate is protected but not reset or enqueued",()=>{
 assert.ok(sql.includes("later.intake_number='PIR-261204-8E819D'"));
 assert.ok(sql.includes("sibling.state='duplicate'"));
 assert.ok(!sql.includes("q.intake_id=later.id"));
});

test("already recovered current source must be a no-op, never requeued by a future migration",()=>{
  for(const x of [
    "if exists", "q.state='verified'", "q.checks_passed=18",
    "q.extraction_fingerprint='0510215116a99ab2ca9fa6144e3884c4e805df27e533b8dab973dcaae97a7a2a'",
    "a.state='review_required'", "a.failure_code='source_pdf_review'",
    "a.extraction_fingerprint='bafb0774bb1de07fa60b6d06165552bdadf54175fcc8d2604eefaca6e80081ed'",
    "RETURN;"
  ])assert.ok(sql.toLowerCase().includes(x.toLowerCase()),x);
  assert.ok(sql.indexOf("IF EXISTS (")<sql.indexOf("SELECT i.id,i.intake_number,i.status AS intake_status"));
});
