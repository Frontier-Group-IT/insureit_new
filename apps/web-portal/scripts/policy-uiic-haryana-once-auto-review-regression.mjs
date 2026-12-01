import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const worker=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
const action=readFileSync(new URL("../app/development/ai-policy-onboarding/actions.ts",import.meta.url),"utf8");
const sql=readFileSync(new URL("../../../supabase/migrations/20261130124000_ai_uiic_haryana_review_once.sql",import.meta.url),"utf8");
test("one named Haryana UIIC 18/18 is the only recovery claim",()=>{
 for(const part of [
   "'697a4714-d32e-44a4-ba6d-66d84e64449b'::uuid",
   "i.intake_number='PIR-261127-50714A'",
   "i.policy_type='motor' and i.status='processing'",
   "i.assigned_to_profile_id is null and i.final_policy_id is null",
   "q.state='verified' and cardinality(q.exception_codes)=0",
   "q.parser_id='united_india_gcv_haryana_mahindra_split_gst_native_pdf'",
   "q.checks_passed=18",
   "a.state='review_required' and a.failure_code='commercial_evidence_review'",
   "a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint",
   "a.operator_profile_id=p_operator_profile_id",
   "d.is_current=true",
   "for update of i skip locked",
   "on conflict on constraint policy_intake_ai_uiic_haryana_review_attempts_pkey do nothing",
 ])assert.ok(sql.includes(part),part);
 assert.equal((sql.match(/where i.id='/g)||[]).length,1);
});
test("old transaction and other policy histories cannot be reset or replayed",()=>{
 assert.match(sql,/create table if not exists public\.policy_intake_ai_uiic_haryana_review_attempts/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/revoke all on public\.policy_intake_ai_uiic_haryana_review_attempts from public, anon, authenticated/);
 assert.match(sql,/current_user <> 'service_role'/);
 assert.match(sql,/not exists \(select 1 from public\.policy_intake_ai_reconciled_recovery_attempts/);
 assert.match(sql,/not exists \(select 1 from public\.policy_intake_ai_canonical_recovery_attempts/);
 assert.match(sql,/not exists\s*\(\s*select 1 from public\.policy_documents/);
 assert.doesNotMatch(sql,/update\s+public\.policy_intake_ai_auto_booking_attempts/i);
 assert.doesNotMatch(sql,/delete\s+from\s+public\./i);
});
test("service actor reuses fully verified authenticated reassessment, not raw booking",()=>{
 const start=worker.indexOf('const haryana=await admin.rpc("claim_ai_auto_booking_uiic_haryana_review_v1"');
 const end=worker.indexOf("// The nine Tata AIG historical claims remain excluded",start);
 assert.ok(start>0&&end>start);
 const lane=worker.slice(start,end);
 assert.match(lane,/p_operator_profile_id:operatorId,p_limit:1/);
 assert.match(lane,/uiicHaryanaReview:true/);
 assert.match(lane,/await processClaim\(claim\)/);
 assert.match(worker,/claim\.uiicHaryanaReview\s*\|\|\s*claim\.uiicHaryanaAuthRepair\s*\?reassessVerifiedUiicHaryanaReview\(claim\.intake_id,true\)/);
 assert.match(worker,/finish_ai_auto_booking_uiic_haryana_review_v1/);
 assert.match(worker,/\["Booking reconciliation","reassessment_precommit_review"\]/);
 assert.match(action,/q\.parser_id!=="united_india_gcv_haryana_mahindra_split_gst_native_pdf"/);
 assert.match(action,/l\.state!=="review_required"/);
 assert.match(action,/loadPolicyIntakeDuplicateMatches\(admin,\[intake\]\)/);
 assert.match(action,/return convertVerifiedAiIntake\(id,true\)/);
});
