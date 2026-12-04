import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const sql=readFileSync(new URL("../../../supabase/migrations/20261204131500_ai_nia_handoff_canonical_once.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../../../apps/web-portal/lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
const handoff=readFileSync(new URL("../../../apps/web-portal/app/policy-intakes/handoff-actions.ts",import.meta.url),"utf8");

test("NIA second-stage claim exactly one source and immutable original terminal ledger",()=>{
 for(const x of [
   "policy_intake_ai_nia_handoff_recovery_attempts",
   "enable row level security",
   "security invoker","current_user <> 'service_role'",
   "p_limit <> 1",
   "'cfa26e42-e25b-4e62-be6e-38daad0d6bd8'::uuid",
   "right(i.intake_number,6)='5E6746'",
   "i.policy_type='motor' and i.processing_lane='automation'",
   "i.status='in_review'","i.assigned_to_profile_id is null and i.final_policy_id is null",
   "d.is_current=true","d.storage_bucket=i.storage_bucket","d.storage_path=i.storage_path",
   "q.state='exception'","q.exception_codes=array['booking_review_required']::text[]",
   "q.last_error_code='nia_registration_must_remain_unregistered'",
   "q.parser_id='new_india_cv_native_pdf' and q.checks_passed=16",
   "a.state='review_required'","a.failure_code='canonical_booking_review'",
   "a.finished_at is not null and a.policy_id is null",
   "a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint",
   "policy_intake_ai_nia_additional_gcv_replays",
   "draft.revision>=1",
   "not exists (select 1 from public.policy_documents",
   "policy_intake_ai_canonical_recovery_attempts",
   "policy_intake_ai_auto_booking_recovery_attempts",
   "for update of q skip locked",
   "on conflict on constraint policy_intake_ai_nia_handoff_recovery_attempts_pkey do nothing",
 ])assert.ok(sql.includes(x),"missing one-time claim guard: "+x);
 assert.doesNotMatch(sql,/\bdelete from\b|\btruncate\b|update public\.policy_intake_ai_auto_booking_attempts/i);
 assert.doesNotMatch(sql,/select\s+public\.claim_ai_auto_booking_nia_handoff_recovery_v1\s*\(/i);
});
test("single terminal finisher can never mark booked unless canonical policy actually exists",()=>{
 assert.ok(sql.includes("finish_ai_auto_booking_nia_handoff_recovery_v1"));
 assert.ok(sql.includes("i.final_policy_id=p_policy_id"));
 assert.ok(sql.includes("r.state='claimed'"));
 assert.ok(sql.includes("p_state not in ('booked','review_required','uncertain')"));
 assert.ok(sql.includes("r.extraction_fingerprint=p_fingerprint"));
 assert.ok(sql.includes("failure_code ~ '^[a-z0-9_]{1,80}$'"));
 assert.ok(sql.includes("revoke all on function public.claim_ai_auto_booking_nia_handoff_recovery_v1"));
 assert.ok(sql.includes("grant execute on function public.finish_ai_auto_booking_nia_handoff_recovery_v1"));
});
test("worker routes only exact NIA claim through separate finisher and canonical booking",()=>{
 assert.ok(worker.includes('claim.niaHandoffRecovery?"finish_ai_auto_booking_nia_handoff_recovery_v1"'));
 assert.ok(worker.includes('admin.rpc("claim_ai_auto_booking_nia_handoff_recovery_v1"'));
 assert.ok(worker.includes("const claim={...item,niaHandoffRecovery:true}"));
 assert.ok(worker.includes("await processClaim(claim)"));
 assert.ok(worker.includes("convertVerifiedAiIntake(claim.intake_id,true)"));
 assert.ok(handoff.includes("||niaReview.eligible||niaAdditionalReview.eligible||uiicReview.eligible"));
});


test("production 42702 fix qualifies recovery RETURNING without weakening exact-one claim guards",()=>{
 const fixed=readFileSync(new URL("../../../supabase/migrations/20261204140000_fix_nia_handoff_claim_42702.sql",import.meta.url),"utf8");
 assert.ok(fixed.includes("insert into public.policy_intake_ai_nia_handoff_recovery_attempts as nia_claim"));
 assert.ok(fixed.includes("returning nia_claim.intake_id,nia_claim.document_id,nia_claim.extraction_fingerprint"));
 assert.ok(!fixed.includes("  returning intake_id,document_id,extraction_fingerprint"));
 for(const guard of [
   "current_user <> 'service_role'",
   "p_limit <> 1",
   "i.id='cfa26e42-e25b-4e62-be6e-38daad0d6bd8'::uuid",
   "q.last_error_code='nia_registration_must_remain_unregistered'",
   "q.parser_id='new_india_cv_native_pdf' and q.checks_passed=16",
   "d.is_current=true",
   "a.state='review_required'",
   "a.failure_code='canonical_booking_review'",
   "on conflict on constraint policy_intake_ai_nia_handoff_recovery_attempts_pkey do nothing",
   "for update of q skip locked"
 ])assert.ok(fixed.includes(guard),"lost NIA one-time guard: "+guard);
 assert.doesNotMatch(fixed,/\bdelete from\b|\btruncate\b|\bupdate public\.policy_intake_ai_auto_booking_attempts\b/i);
});
