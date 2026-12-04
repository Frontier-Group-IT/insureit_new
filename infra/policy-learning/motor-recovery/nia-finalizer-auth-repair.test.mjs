import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const sql=readFileSync(new URL("../../../supabase/migrations/20261204160000_ai_nia_5e6746_finalizer_auth_recovery.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../../../apps/web-portal/lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
const previous=readFileSync(new URL("../../../supabase/migrations/20261204131500_ai_nia_handoff_canonical_once.sql",import.meta.url),"utf8");

test("unique immutable third-stage audit and service-role-only operations",()=>{
 for(const required of [
  "create table public.policy_intake_ai_nia_finalizer_auth_recovery_attempts",
  "intake_id uuid primary key",
  "enable row level security",
  "revoke all on public.policy_intake_ai_nia_finalizer_auth_recovery_attempts from public,anon,authenticated",
  "security invoker",
  "current_user <> 'service_role'",
  "p_limit <> 1",
  "on conflict on constraint policy_intake_ai_nia_finalizer_auth_recovery_attempts_pkey do nothing",
  "returning repair.intake_id,repair.document_id,repair.extraction_fingerprint",
  "and r.state='claimed'",
 ]) assert.ok(sql.includes(required), "missing third-stage protection: "+required);
 assert.doesNotMatch(sql,/\bdelete from\b|\btruncate\b|update public\.policy_intake_ai_nia_handoff_recovery_attempts\b|update public\.policy_intake_ai_auto_booking_attempts\b/i);
 assert.doesNotMatch(sql,/select\s+public\.claim_ai_auto_booking_nia_finalizer_auth_recovery_v1\s*\(/i);
 assert.ok(previous.includes("post_certified_nia_handoff_parity_fix"));
});

test("claim remains exact NIA 5E6746, source-bound, two terminal deterministic reviews and duplicate protected",()=>{
 for(const required of [
   "i.id='cfa26e42-e25b-4e62-be6e-38daad0d6bd8'::uuid",
   "i.intake_number='PIR-261204-5E6746'",
   "i.policy_type='motor' and i.processing_lane='automation'",
   "i.status='in_review' and i.final_policy_id is null",
   "i.assigned_to_profile_id is null",
   "q.state='exception'",
   "q.exception_codes=array['booking_review_required']::text[]",
   "q.last_error_code='bulk_conversion_review_required'",
   "q.parser_id='new_india_cv_native_pdf' and q.checks_passed=16",
   "q.lease_id is null and q.leased_until is null",
   "d.is_current=true",
   "d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path",
   "original.operator_profile_id=p_operator_profile_id",
   "previous.operator_profile_id=p_operator_profile_id",
   "original.state='review_required'",
   "previous.state='review_required'",
   "original.failure_code='canonical_booking_review'",
   "previous.failure_code='canonical_booking_review'",
   "original.finished_at is not null and original.policy_id is null",
   "previous.finished_at is not null and previous.policy_id is null",
   "previous.reason='post_certified_nia_handoff_parity_fix'",
   "replay.source_rule='nia_additional_gcv_source_v1'",
   "draft.revision>=1",
   "not exists (select 1 from public.policy_documents pd where pd.source_intake_id=i.id)",
   "not exists(select 1 from public.policy_intake_ai_canonical_recovery_attempts",
   "not exists(select 1 from public.policy_intake_ai_auto_booking_recovery_attempts",
   "not exists(select 1 from public.policy_intake_ai_stranded_claim_recovery",
   "not exists(select 1 from public.policy_intake_ai_nia_finalizer_auth_recovery_attempts",
   "limit p_limit for update of q skip locked"
 ]) assert.ok(sql.includes(required), "claim must fail closed on: "+required);
 assert.match(sql,/public\.policies p[\s\S]*?p\.policy_no_normalized/);
 assert.match(sql,/peer\.id<>i\.id[\s\S]*?peer\.status not in \('completed','rejected'\)/);
});

test("finalizer patch is drift-locked and requires a verified 16/16 current source in SAME transaction",()=>{
 for(const required of [
  "md5(original_body)<>'05d051d73139656aa6be52552fda3398'",
  "nia_finalizer_recovery_finalizer_drift",
  "nia_finalizer_recovery_anchor_missing_or_ambiguous",
  "execute replace(original_body,anchor,replacement)",
  "repair.intake_id='cfa26e42-e25b-4e62-be6e-38daad0d6bd8'::uuid",
  "v_intake.intake_number='PIR-261204-5E6746'",
  "repair.operator_profile_id=v_actor and repair.state='claimed'",
  "repair.recovery_reason='nia_5e6746_finalizer_auth_repair'",
  "original.operator_profile_id=v_actor",
  "first_recovery.operator_profile_id=v_actor",
  "q.state='verified' and cardinality(q.exception_codes)=0",
  "q.parser_id='new_india_cv_native_pdf' and q.checks_passed=16",
  "q.document_id=repair.document_id",
  "q.extraction_fingerprint=repair.extraction_fingerprint",
  "d.intake_id=p_intake_id and d.is_current=true",
  "d.storage_bucket=v_intake.storage_bucket",
  "d.storage_path=v_intake.storage_path",
 ]) assert.ok(sql.includes(required), "missing canonical security boundary: "+required);
 const auth=sql.split("replacement text := $auth$")[1]?.split("$auth$;")[0]??"";
 assert.match(auth,/original\.state='review_required'/);
 assert.match(auth,/first_recovery\.state='review_required'/);
 assert.match(auth,/not exists\(select 1 from public\.policy_documents/);
 assert.doesNotMatch(auth,/q\.state in \('exception','verified'\)/);
});

test("finisher only records booked once real canonical policy + linked policy copy exist",()=>{
 for(const required of [
   "i.status='completed' and i.final_policy_id=p_policy_id",
   "join public.policies p on p.id=i.final_policy_id",
   "join public.policy_documents pd on pd.policy_id=p.id and pd.source_intake_id=i.id",
   "p_state not in ('booked','review_required','uncertain')",
   "p_failure_code !~ '^[a-z0-9_]{1,80}$'",
   "r.extraction_fingerprint=p_fingerprint and r.state='claimed'",
 ])assert.ok(sql.includes(required), "missing finisher protection: "+required);
});

test("worker is default OFF, routes only new claim and finisher, preserves old recovery",()=>{
 assert.ok(worker.includes('if(process.env.INSUREIT_ENABLE_NIA_5E6746_FINALIZER_AUTH_REPAIR==="1"){'));
 assert.ok(worker.includes('admin.rpc("claim_ai_auto_booking_nia_finalizer_auth_recovery_v1"'));
 assert.ok(worker.includes('claim.niaFinalizerAuthRecovery?"finish_ai_auto_booking_nia_finalizer_auth_recovery_v1"'));
 assert.ok(worker.includes("const claim={...item,niaFinalizerAuthRecovery:true}"));
 assert.ok(worker.includes("await processClaim(claim)"));
 assert.ok(worker.includes('admin.rpc("claim_ai_auto_booking_nia_handoff_recovery_v1"'));
 assert.ok(worker.includes("convertVerifiedAiIntake(claim.intake_id,true)"));
 assert.ok(worker.includes('throw Error("auto_booking_nia_finalizer_repair_unavailable")'));
});
