import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../infra/sql/claim_ai_auto_booking_digit_b50ee3_once_20261212.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
for(const source of [
 "PIR-261210-B50EE3",
 "3d3130ea-1fa5-4ac8-b4a0-c9aab70ce204",
 "37c51700-80fd-439d-a3e1-3f0554508741",
 "go_digit_jcb_new_unregistered_native_pdf",
 "D314481275",
 "RAJ3DXS5E03670567",
 "a.failure_code='extraction_review'",
 "a.state='review_required'",
 "a.operator_profile_id=p_operator_profile_id",
 "draft.revision=1",
 "q.checks_passed=18",
 "q.state='verified'",
 "d.is_current=true",
 "d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path",
 "policy_endorsement_numbers",
 "policy_documents",
 "policy_intake_ai_canonical_recovery_attempts",
 "policy_intake_ai_reconciled_recovery_attempts",
 "policy_intake_ai_auto_booking_recovery_attempts",
 "policy_intake_ai_stranded_claim_recovery",
 "FOR UPDATE OF i SKIP LOCKED",
 "ON CONFLICT (intake_id) DO NOTHING",
 "current_user <> 'service_role'",
 "SECURITY INVOKER",
 "ENABLE ROW LEVEL SECURITY",
 "REVOKE ALL ON TABLE",
 "claim_ai_auto_booking_digit_b50ee3_once_v1",
 "finish_ai_auto_booking_digit_b50ee3_once_v1"
])assert.ok(sql.includes(source),"Missing exact recovery control: "+source);
assert.equal(sql.includes("UPDATE public.policy_intake_ai_auto_booking_attempts"),false,
  "Original booking attempt must remain immutable");
assert.equal(sql.includes("DELETE FROM public.policy_intake_ai_auto_booking_attempts"),false,
  "Never delete an original attempt");
assert.equal((sql.match(/CREATE OR REPLACE FUNCTION/g)||[]).length,2);
assert.equal((sql.match(/p_limit<>1/g)||[]).length,1);
assert.ok(worker.includes('digitB50ee3Once?"finish_ai_auto_booking_digit_b50ee3_once_v1"'));
assert.ok(worker.includes('admin.rpc("claim_ai_auto_booking_digit_b50ee3_once_v1"'));
assert.ok(worker.includes("const claim={...item,digitB50ee3Once:true};"));
assert.ok(worker.includes("await processClaim(claim);"));
assert.ok(worker.includes('await finish(claim,"uncertain","conversion_outcome_unknown",null);'));
assert.ok(worker.includes("autoBookingEnabled()"));
console.log("Exact B50EE3 single-claim and canonical conversion regression: PASS");
