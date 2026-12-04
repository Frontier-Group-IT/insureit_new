import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const reparse=readFileSync("supabase/migrations/20261205004000_uiic_lpk909_exact_model_source_reparse.sql","utf8");
const recovery=readFileSync("supabase/migrations/20261205004100_uiic_uk14_lpk_one_use_booking_recovery.sql","utf8");
const worker=readFileSync("apps/web-portal/lib/ai-policy-auto-booking-server.ts","utf8");

test("model replay is audited and limited to one original document, never a booking retry",()=>{
 for(const guard of ["PIR-261204-37BCA2","43c8ded8-6f79-4f4d-a496-b1b0d908987b",
 "23fc727d-cc0f-4ce1-8e10-2aa346fda0f2","bafb0774bb1de07fa60b6d06165552bdadf54175fcc8d2604eefaca6e80081ed",
 "9deaa8b7-2644-4b6a-899c-eb826b093e3e",
 "original_booking_state","source_pdf_review","policy_intake_ai_uiic_lpk909_source_replay_audit",
 "policy_intake_ai_duplicate_match_evidence","policy_intake_ai_uiic_lpk909_model_reparse_audit",
 "FOR UPDATE OF i,q","GET DIAGNOSTICS changed=ROW_COUNT"])
   assert.ok(reparse.includes(guard),guard);
 assert.ok(!reparse.includes("UPDATE public.policy_intake_ai_auto_booking_attempts"));
 assert.ok(!reparse.includes("UPDATE public.policy_intake_requests"));
 assert.ok(!reparse.includes("PIR-261204-8E819D'::uuid"));
});
test("one-use service-only booking claim has exact old and fresh fingerprint, current PDF and proof of duplicate",()=>{
 for(const guard of [
 "policy_intake_ai_uiic_uk14_lpk_recovery_attempts","PIR-261204-37BCA2",
 "43c8ded8-6f79-4f4d-a496-b1b0d908987b",
 "23fc727d-cc0f-4ce1-8e10-2aa346fda0f2",
 "policy_intake_ai_uiic_lpk909_model_reparse_audit",
 "model.previous_fingerprint=a.extraction_fingerprint",
 "q.extraction_fingerprint<>model.previous_fingerprint",
 "a.state='review_required' AND a.failure_code='source_pdf_review'",
 "q.parser_id='united_india_gcv_native_pdf' AND q.checks_passed=18",
 "q.state='verified' AND q.exception_codes=ARRAY[]::text[]",
 "ON CONFLICT DO NOTHING","SKIP LOCKED",
 "sibling.state='duplicate'","PIR-261204-8E819D",
 "policy_no_normalized='2230003126P113797727'",
 "original.state='review_required'",
 "7db9e2bb905d643a4c6508a55a703254",
 "uiic_uk14_lpk_finalizer_drift",
 "ENABLE ROW LEVEL SECURITY",
 "REVOKE ALL ON public.policy_intake_ai_uiic_uk14_lpk_recovery_attempts",
 "GRANT EXECUTE ON FUNCTION public.claim_ai_auto_booking_uiic_uk14_lpk_v1",
 ]) assert.ok(recovery.includes(guard),guard);
 assert.ok(!/\bDELETE FROM\b|\bTRUNCATE\b|\bUPDATE public\.policies\b|\bUPDATE public\.policy_intake_ai_auto_booking_attempts\b/i.test(recovery));
});
test("worker uses existing authenticated Convert and verifies canonical booked state before finishing",()=>{
 for(const guard of ["uiicUk14LpkRecovery?:boolean",
 "claim_ai_auto_booking_uiic_uk14_lpk_v1","finish_ai_auto_booking_uiic_uk14_lpk_v1",
 "uiicUk14LpkRecovery:true","await processClaim(claim)",
 "convertVerifiedAiIntake(claim.intake_id,true)"])
   assert.ok(worker.includes(guard),guard);
 assert.ok(recovery.includes("JOIN public.policy_documents pd ON pd.source_intake_id=i.id AND pd.policy_id=p.id"));
});
