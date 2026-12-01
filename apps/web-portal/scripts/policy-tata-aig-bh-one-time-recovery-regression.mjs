import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../supabase/migrations/20261201130000_ai_tata_bh_once_review_repair.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
const mapper=readFileSync(new URL("../lib/policy-ocr-onboarding-apply.ts",import.meta.url),"utf8");
test("specific previously failed Tata BH source and missing-plate draft may be recovered once",()=>{
 for(const required of [
 "i.id='8daff515-14cf-4336-8524-0c27a7f5fba7'::uuid",
 "i.intake_number='PIR-261201-8D0360'",
 "q.state='exception'",
 "q.exception_codes=array['booking_review_required']::text[]",
 "q.last_error_code='bulk_conversion_review_required'",
 "q.parser_id='tata_aig_private_car_saod_n8n_native_pdf'",
 "q.checks_passed=18",
 "a.state='review_required' and a.failure_code='canonical_booking_review'",
 "a.operator_profile_id=p_operator_profile_id",
 "a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint",
 "draft.revision=1",
 "coalesce(draft.draft_payload->>'registrationNo','')=''",
 "draft.draft_payload->>'registrationMode'='registered'",
 "draft.draft_payload->>'policyProduct'='SAOD'",
 "draft.draft_payload->>'issuanceDate'='2026-11-30'",
 "field->>'value'='25BH1812T'",
 "on conflict on constraint policy_intake_ai_tata_bh_repair_attempts_pkey do nothing",
 "for update of i skip locked",
 ])assert.ok(sql.includes(required),required);
});
test("no guessed original plates or reset of terminal original attempts",()=>{
 for(const text of [
 "not exists (select 1 from public.policies p",
 "not exists (select 1 from public.vehicles v",
 "not exists (select 1 from public.policy_documents pd",
 "not exists (select 1 from public.audit_logs log",
 "not exists (select 1 from public.policy_intake_ai_tata_bh_repair_attempts z",
 "current_user <> 'service_role'",
 "enable row level security",
 ])assert.ok(sql.includes(text),text);
 assert.doesNotMatch(sql,/update\s+public\.policy_intake_ai_auto_booking_attempts/i);
 assert.doesNotMatch(sql,/delete\s+from\s+public\./i);
 assert.doesNotMatch(sql,/set\s+role\s+postgres/i);
});
test("only exact active recovery with verified source can authorize canonical finalizer",()=>{
 assert.match(sql,/pg_get_functiondef\('public\.finalize_policy_intake_motor_v1\(uuid,jsonb,integer\)'::regprocedure\)/);
 assert.match(sql,/tata_bh_finalizer_guard_changed/);
 assert.match(sql,/repair\.state=''claimed''/);
 assert.match(sql,/repair\.operator_profile_id=v_actor/);
 assert.match(sql,/v_intake\.intake_number=''PIR-261201-8D0360''/);
 assert.match(sql,/q\.parser_id=''tata_aig_private_car_saod_n8n_native_pdf''/);
 assert.match(sql,/q\.checks_passed=18/);
 assert.match(sql,/d\.is_current=true/);
});
test("canonical worker uses one independent BH claim and finishes it without replay",()=>{
 assert.match(worker,/claim_ai_auto_booking_tata_bh_repair_v1/);
 assert.match(worker,/finish_ai_auto_booking_tata_bh_repair_v1/);
 assert.match(worker,/tataBhRepair:true/);
 assert.match(worker,/await processClaim\(claim\)/);
 assert.match(worker,/withAutomaticPolicyBooking\(/);
 assert.match(mapper,/const bharatPlate=/);
 assert.match(mapper,/existingPlate\|\|bharatPlate/);
});
