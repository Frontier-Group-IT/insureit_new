import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const sql=readFileSync(new URL("../../../supabase/migrations/20261201054500_ai_uiic_haryana_auth_repair_once.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
test("exact named Haryana failed canonical authorization may be repaired once",()=>{
 for(const required of [
  "'697a4714-d32e-44a4-ba6d-66d84e64449b'::uuid",
  "i.intake_number='PIR-261127-50714A'",
  "i.policy_type='motor' and i.status='in_review'",
  "i.final_policy_id is null and i.assigned_to_profile_id is null",
  "q.state='verified' and cardinality(q.exception_codes)=0",
  "q.parser_id='united_india_gcv_haryana_mahindra_split_gst_native_pdf'",
  "q.checks_passed=18",
  "a.state='review_required' and a.failure_code='commercial_evidence_review'",
  "h.state='review_required' and h.failure_code='canonical_booking_review'",
  "a.operator_profile_id=p_operator_profile_id and h.operator_profile_id=p_operator_profile_id",
  "a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint",
  "h.document_id=q.document_id and h.extraction_fingerprint=q.extraction_fingerprint",
  "d.is_current=true",
  "for update of i skip locked",
  "on conflict on constraint policy_intake_ai_uiic_haryana_auth_repair_attempts_pkey do nothing",
 ])assert.ok(sql.includes(required),required);
 assert.equal((sql.match(/where i\.id='/g)||[]).length,1);
});
test("never erases prior records or retries an uncertain state",()=>{
 assert.match(sql,/enable row level security/);
 assert.match(sql,/current_user <> 'service_role'/);
 assert.match(sql,/not exists\(select 1 from public\.policies p/);
 assert.match(sql,/not exists\(select 1 from public\.vehicles v/);
 assert.match(sql,/not exists\(select 1 from public\.policy_documents pd/);
 assert.match(sql,/not exists\(select 1 from public\.audit_logs log/);
 assert.match(sql,/policy_intake_ai_uiic_haryana_auth_repair_attempts prior/);
 assert.doesNotMatch(sql,/update\s+public\.policy_intake_ai_uiic_haryana_review_attempts/i);
 assert.doesNotMatch(sql,/delete\s+from\s+public\./i);
});
test("finalizer only adds one named verified current-source and active-claim route",()=>{
 assert.match(sql,/pg_get_functiondef\('public\.finalize_policy_intake_motor_v1\(uuid,jsonb,integer\)'::regprocedure\)/);
 assert.match(sql,/haryana_auth_repair_finalizer_guard_changed/);
 assert.match(sql,/repair\.state=''claimed''/);
 assert.match(sql,/repair\.operator_profile_id=v_actor/);
 assert.match(sql,/v_intake\.intake_number=''PIR-261127-50714A''/);
 assert.match(sql,/q\.parser_id=''united_india_gcv_haryana_mahindra_split_gst_native_pdf''/);
 assert.match(sql,/d\.is_current=true/);
 assert.match(sql,/d\.storage_path=v_intake\.storage_path/);
 assert.doesNotMatch(sql,/set\s+role\s+postgres/i);
});
test("worker uses authorized Haryana reassessment and terminal repair ledger",()=>{
 assert.match(worker,/claim_ai_auto_booking_uiic_haryana_auth_repair_v1/);
 assert.match(worker,/finish_ai_auto_booking_uiic_haryana_auth_repair_v1/);
 assert.match(worker,/uiicHaryanaAuthRepair:true/);
 assert.match(worker,/claim\.uiicHaryanaReview\|\|claim\.uiicHaryanaAuthRepair/);
 assert.match(worker,/reassessVerifiedUiicHaryanaReview\(claim\.intake_id,true\)/);
 assert.match(worker,/withAutomaticPolicyBooking\(/);
 assert.match(worker,/await processClaim\(claim\)/);
});
