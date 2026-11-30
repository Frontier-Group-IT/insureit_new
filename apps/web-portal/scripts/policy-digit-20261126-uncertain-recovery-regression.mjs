import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const worker=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
const sql=readFileSync(new URL("../../../supabase/migrations/20261130131500_ai_digit_uncertain_source_bound_once.sql",import.meta.url),"utf8");
test("only original uncertain Go Digit intake may be claimed, with old ledger preserved",()=>{
 for(const part of [
  "'6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid",
  "i.intake_number='PIR-261125-E99B5C'",
  "i.policy_type='motor' and i.status='processing'",
  "i.final_policy_id is null and i.assigned_to_profile_id is null",
  "q.parser_id='go_digit_jcb_new_unregistered_native_pdf'",
  "q.checks_passed=18",
  "q.state='verified' and cardinality(q.exception_codes)=0",
  "a.state='uncertain' and a.failure_code='conversion_outcome_unknown'",
  "a.operator_profile_id=p_operator_profile_id",
  "a.document_id=q.document_id and a.extraction_fingerprint=e.original_booking_fingerprint",
  "e.extraction_fingerprint=q.extraction_fingerprint",
  "q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'",
  "e.original_execution_id='2587'",
  "e.original_booking_fingerprint ~ '^[a-fA-F0-9]{64}
  "e.checks_passed=18",
  "o.metadata->>'eTag'=e.storage_etag",
  "o.updated_at=e.storage_updated_at",
  "d.is_current=true",
  "jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0",
  "for update of i skip locked",
  "on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing",
 ])assert.ok(sql.includes(part),part);
 assert.equal((sql.match(/where i.id='/g)||[]).length,1);
});
test("register, original PDF provenance, previous recoveries and audit block duplicates",()=>{
 assert.match(sql,/not exists \(select 1 from public\.policies p/);
 assert.match(sql,/regexp_replace\(upper\(coalesce\(p\.policy_no,''\)\)/);
 assert.match(sql,/not exists \(select 1 from public\.vehicles v/);
 assert.match(sql,/regexp_replace\(upper\(coalesce\(v\.chassis_no,''\)\)/);
 assert.match(sql,/not exists \(select 1 from public\.policy_documents pd/);
 assert.match(sql,/not exists \(select 1 from public\.audit_logs log/);
 assert.match(sql,/not exists \(select 1 from public\.policy_intake_ai_reconciled_recovery_attempts prior/);
 assert.match(sql,/not exists \(select 1 from public\.policy_intake_ai_canonical_recovery_attempts prior/);
 assert.match(sql,/not exists \(select 1 from public\.policy_intake_ai_digit_20261126_recovery_attempts prior/);
 assert.match(sql,/not exists \(\s*select 1 from public\.policy_intake_onboarding_drafts draft/);
 assert.match(sql,/2026-11-26 10:12:32\.776\+00/);
 assert.doesNotMatch(sql,/update\s+public\.policy_intake_ai_auto_booking_attempts/i);
 assert.doesNotMatch(sql,/delete\s+from\s+public\./i);
});
test("private evidence, ledger and RPC remain service-only and exactly once",()=>{
 assert.match(sql,/enable row level security/g);
 assert.match(sql,/revoke all on public\.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated/);
 assert.match(sql,/revoke all on public\.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated/);
 assert.match(sql,/current_user <> 'service_role'/);
 assert.match(sql,/grant execute on function public\.claim_ai_auto_booking_digit_uncertain_20261126_v1/);
 assert.match(sql,/grant execute on function public\.finish_ai_auto_booking_digit_uncertain_20261126_v1/);
 assert.match(sql,/r\.state='claimed'|rec\.state='claimed'/);
});
test("existing authenticated canonical worker gets one new recovery without resetting original",()=>{
 assert.match(worker,/claim_ai_auto_booking_digit_uncertain_20261126_v1/);
 assert.match(worker,/finish_ai_auto_booking_digit_uncertain_20261126_v1/);
 assert.match(worker,/digitUncertain20261126:true/);
 assert.match(worker,/p_operator_profile_id:operatorId,p_limit:1/);
 assert.match(worker,/await processClaim\(claim\)/);
 assert.match(worker,/withAutomaticPolicyBooking\(/);
 assert.match(worker,/convertVerifiedAiIntake\(claim\.intake_id,true\)/);
});
",
  "e.checks_passed=18",
  "o.metadata->>'eTag'=e.storage_etag",
  "o.updated_at=e.storage_updated_at",
  "d.is_current=true",
  "jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0",
  "for update of i skip locked",
  "on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing",
 ])assert.ok(sql.includes(part),part);
 assert.equal((sql.match(/where i.id='/g)||[]).length,1);
});
test("register, original PDF provenance, previous recoveries and audit block duplicates",()=>{
 assert.match(sql,/not exists \(select 1 from public\.policies p/);
 assert.match(sql,/regexp_replace\(upper\(coalesce\(p\.policy_no,''\)\)/);
 assert.match(sql,/not exists \(select 1 from public\.vehicles v/);
 assert.match(sql,/regexp_replace\(upper\(coalesce\(v\.chassis_no,''\)\)/);
 assert.match(sql,/not exists \(select 1 from public\.policy_documents pd/);
 assert.match(sql,/not exists \(select 1 from public\.audit_logs log/);
 assert.match(sql,/not exists \(select 1 from public\.policy_intake_ai_reconciled_recovery_attempts prior/);
 assert.match(sql,/not exists \(select 1 from public\.policy_intake_ai_canonical_recovery_attempts prior/);
 assert.match(sql,/not exists \(select 1 from public\.policy_intake_ai_digit_20261126_recovery_attempts prior/);
 assert.match(sql,/not exists \(\s*select 1 from public\.policy_intake_onboarding_drafts draft/);
 assert.match(sql,/2026-11-26 10:12:32\.776\+00/);
 assert.doesNotMatch(sql,/update\s+public\.policy_intake_ai_auto_booking_attempts/i);
 assert.doesNotMatch(sql,/delete\s+from\s+public\./i);
});
test("private evidence, ledger and RPC remain service-only and exactly once",()=>{
 assert.match(sql,/enable row level security/g);
 assert.match(sql,/revoke all on public\.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated/);
 assert.match(sql,/revoke all on public\.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated/);
 assert.match(sql,/current_user <> 'service_role'/);
 assert.match(sql,/grant execute on function public\.claim_ai_auto_booking_digit_uncertain_20261126_v1/);
 assert.match(sql,/grant execute on function public\.finish_ai_auto_booking_digit_uncertain_20261126_v1/);
 assert.match(sql,/r\.state='claimed'|rec\.state='claimed'/);
});
test("existing authenticated canonical worker gets one new recovery without resetting original",()=>{
 assert.match(worker,/claim_ai_auto_booking_digit_uncertain_20261126_v1/);
 assert.match(worker,/finish_ai_auto_booking_digit_uncertain_20261126_v1/);
 assert.match(worker,/digitUncertain20261126:true/);
 assert.match(worker,/p_operator_profile_id:operatorId,p_limit:1/);
 assert.match(worker,/await processClaim\(claim\)/);
 assert.match(worker,/withAutomaticPolicyBooking\(/);
 assert.match(worker,/convertVerifiedAiIntake\(claim\.intake_id,true\)/);
});
