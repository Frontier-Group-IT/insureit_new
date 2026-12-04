import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync("supabase/migrations/20261205000500_uiic_ef9191_second_stage_source_gate.sql","utf8");
const actions=readFileSync("apps/web-portal/app/development/ai-policy-onboarding/actions.ts","utf8");
const worker=readFileSync("apps/web-portal/lib/ai-policy-auto-booking-server.ts","utf8");

test("second-stage is one exact intake with unchanged PDF, terminal original and first recovery",()=>{
 const id="7e874e1e-37da-4cf1-9cb4-85bfd44e48e9";
 assert.ok(sql.includes(id));
 for(const other of ["f9d7d07c-68a3-4919-b87f-b9d9a24907ee","d5b59319-d5c7-4fd9-b129-610d50234af6"])
  assert.ok(!sql.includes(other));
 for(const expected of [
  "bb044cb4-f102-4b8a-be92-14b3a62a5875",
  "879fc46e99f55d2f6b086da1a257fcb8f0c31033dfa358bb60f798df361ea9da",
  "original.failure_code='commercial_identity_review'",
  "first_attempt.failure_code='extraction_review'",
  "first_attempt.state='review_required'",
  "q.exception_codes=ARRAY['insured_name_mismatch']::text[]",
  "draft.revision=2",
  "draft.draft_payload->>'insuredName'",
  "q.checks_passed=17",
  "i.matched_customer_id IS NULL",
  "i.assigned_to_profile_id IS NULL",
  "source_replay",
  "UIIC original insured name",
  "public.customers",
  "public.policies",
  "public.vehicles",
  "policy_intake_ai_uiic_ef9191_second_stage_attempts",
  "ON CONFLICT DO NOTHING",
 ])assert.ok(sql.includes(expected),expected);
 assert.ok(!/\bTRUNCATE\b|\bDELETE FROM\b|\bUPDATE public\.policy_intake_ai_auto_booking_attempts\b/i.test(sql));
});
test("finalizer remains drift-pinned and guarded by confirmed canonical source verification",()=>{
 for(const expected of ["2c91491eaa28ad9a45b49049ab3d4c02","uiic_ef9191_second_stage_finalizer_drift",
  "finalize_policy_intake_motor_v1","stage2.state='claimed'","q.state='verified'",
  "cardinality(q.exception_codes)=0","q.document_id=stage2.document_id",
  "stage1.state='review_required'","NOT EXISTS(SELECT 1 FROM public.policy_documents"])
  assert.ok(sql.includes(expected),expected);
});
test("pre-read exception gate requires live exact second-stage claim; worker reuses canonical Convert",()=>{
 const key=actions.indexOf("const ef9191SecondStage=queued?.state");
 assert.ok(key>=0);
 const block=actions.slice(key,actions.indexOf("const heldReview=",key)+1200);
 for(const guard of [
  'id==="7e874e1e-37da-4cf1-9cb4-85bfd44e48e9"',
  'queued.parser_id==="united_india_motorcycle_tp_native_pdf"',
  'queued.exception_codes[0]==="insured_name_mismatch"',
  '"policy_intake_ai_uiic_ef9191_second_stage_attempts"',
  '.eq("state","claimed")',
  '.eq("document_id",queued.document_id)',
  '.eq("extraction_fingerprint",queued.extraction_fingerprint)',
  'ef9191SecondStage?.data?.intake_id===id',
 ])assert.ok(block.includes(guard),guard);
 for(const guard of [
  "claim_ai_auto_booking_uiic_ef9191_second_stage_v1",
  "finish_ai_auto_booking_uiic_ef9191_second_stage_v1",
  "uiicEf9191SecondStage:true",
  "convertVerifiedAiIntake(claim.intake_id,true)",
  "await processClaim(claim)",
 ])assert.ok(worker.includes(guard),guard);
});
