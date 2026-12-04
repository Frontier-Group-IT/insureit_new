import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync("supabase/migrations/20261204234500_uiic_motorcycle_tp_exact_three_canonical_source_replay.sql","utf8");
test("original three reviewed motorcycle TP sources are the ONLY replay keys",()=>{
 for(const id of [
 "f9d7d07c-68a3-4919-b87f-b9d9a24907ee",
 "d5b59319-d5c7-4fd9-b129-610d50234af6",
 "7e874e1e-37da-4cf1-9cb4-85bfd44e48e9",
 ])assert.ok(sql.includes(id),id);
 assert.equal((sql.match(/::uuid,\s*'[^']{64}'/g)||[]).length,3);
 assert.ok(sql.includes("ack.extraction_fingerprint=q.extraction_fingerprint"));
 assert.ok(sql.includes("q.parser_id='united_india_motorcycle_tp_native_pdf'"));
 assert.ok(sql.includes("q.checks_passed=17"));
 assert.ok(sql.includes("q.exception_codes=array['booking_review_required']::text[]"));
});
test("replay requires current PDF, no assignment, no draft and no prior auto-booking",()=>{
 for(const guard of [
 "d.is_current=true",
 "d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path",
 "i.assigned_to_profile_id is null",
 "i.final_policy_id is null",
 "policy_intake_ai_auto_booking_attempts",
 "policy_intake_onboarding_drafts",
 "policy_documents",
 "on conflict do nothing",
 "q.extraction_fingerprint=r.original_fingerprint",
 "q.state='exception'",
 ])assert.ok(sql.includes(guard),guard);
 assert.ok(sql.includes("policy_intake_ai_uiic_motorcycle_tp_canonical_replays"));
 assert.ok(!sql.includes("delete from"));
 assert.ok(!sql.includes("truncate "));
 assert.ok(!sql.includes("update public.policies"));
});
