import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync("supabase/migrations/20261204235500_uiic_motorcycle_tp_three_terminal_class_recovery.sql","utf8");
const worker=readFileSync("apps/web-portal/lib/ai-policy-auto-booking-server.ts","utf8");
test("all and only the three source-replayed UIIC motorcycle terminal holds qualify",()=>{
 const ids=[
  "f9d7d07c-68a3-4919-b87f-b9d9a24907ee",
  "d5b59319-d5c7-4fd9-b129-610d50234af6",
  "7e874e1e-37da-4cf1-9cb4-85bfd44e48e9"
 ];
 for(const id of ids)assert.ok(sql.includes(id),id);
 assert.match(sql,/q\.parser_id='united_india_motorcycle_tp_native_pdf'/);
 assert.match(sql,/q\.checks_passed=17/);
 assert.match(sql,/draft\.draft_payload->>'vehicleClass'='TWP'/);
 assert.match(sql,/original\.failure_code='commercial_identity_review'/);
 assert.match(sql,/original\.extraction_fingerprint=q\.extraction_fingerprint/);
 assert.match(sql,/source_replay\.document_id=q\.document_id/);
 assert.match(sql,/q\.state='exception'/);
 assert.match(sql,/q\.last_error_code='bulk_conversion_review_required'/);
 assert.match(sql,/original\.operator_profile_id=p_operator_profile_id/);
 assert.match(sql,/i\.assigned_to_profile_id IS NULL/);
 assert.match(sql,/i\.final_policy_id IS NULL/);
});
test("recovery does not change the old terminal ledger or bypass canonical finalize",()=>{
 assert.match(sql,/CREATE TABLE public\.policy_intake_ai_uiic_motorcycle_tp_booking_recoveries/);
 assert.match(sql,/ON CONFLICT DO NOTHING/);
 assert.match(sql,/state='claimed'/);
 assert.match(sql,/finalize_policy_intake_motor_v1/);
 assert.match(sql,/uiic_motorcycle_tp_finalizer_drift/);
 assert.match(sql,/60effef78413ef049b7dbfb120418b7c/);
 assert.match(sql,/NOT EXISTS\(SELECT 1 FROM public\.policy_documents pd WHERE pd\.source_intake_id=p_intake_id\)/);
 assert.match(sql,/p_state='booked'/);
 assert.match(sql,/pd\.source_intake_id=i\.id/);
 assert.ok(!/\bDELETE FROM\b|\bTRUNCATE\b|\bUPDATE public\.policy_intake_ai_auto_booking_attempts\b/i.test(sql));
});
test("worker uses authenticated canonical conversion and new single-use finisher",()=>{
 assert.match(worker,/claim_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1/);
 assert.match(worker,/finish_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1/);
 assert.match(worker,/uiicMotorcycleClassRecovery:true/);
 assert.match(worker,/await processClaim\(claim\)/);
 assert.match(worker,/withAutomaticPolicyBooking\(/);
 assert.match(worker,/convertVerifiedAiIntake\(claim\.intake_id,true\)/);
 assert.match(worker,/PGRST202/);
});
