import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../supabase/migrations/20261204171000_ai_motor_rulepack_source_replays.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../../../apps/web-portal/lib/ai-policy-onboarding-queue-server.ts",import.meta.url),"utf8");
test("source rulepack is reusable and repeatable only across distinct rule revisions",()=>{
  for(const required of [
    "create table if not exists public.policy_intake_ai_rulepack_registry",
    "create table if not exists public.policy_intake_ai_rulepack_replays",
    "primary key(intake_id,document_id,rule_id,rule_revision)",
    "on conflict do nothing",
    "rule.is_enabled=true",
    "rule.prior_error_code=q.last_error_code",
    "previous.rule_id=rule.rule_id",
    "previous.rule_revision=rule.rule_revision",
    "limit p_max for update of q skip locked",
    "return n;",
  ])assert.ok(sql.includes(required),required);
});
test("replay cannot touch OCR/drafts, human work, verified rows or booking",()=>{
  for(const required of [
    "current_user <> 'service_role'",
    "enable row level security",
    "revoke all on public.policy_intake_ai_rulepack_registry from public,anon,authenticated",
    "revoke all on public.policy_intake_ai_rulepack_replays from public,anon,authenticated",
    "q.state in ('exception','unsupported')",
    "q.checks_passed=0 and q.parser_id is null",
    "i.processing_lane='automation'",
    "i.status='processing' and i.final_policy_id is null",
    "i.assigned_to_profile_id is null",
    "i.ocr_status in ('pending','failed')",
    "i.ocr_fields='[]'::jsonb",
    "d.id=q.document_id and d.intake_id=i.id and d.is_current=true",
    "d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path",
    "policy_intake_onboarding_drafts draft",
    "policy_intake_ai_auto_booking_attempts booking",
    "q.lease_id is null",
  ])assert.ok(sql.includes(required),required);
  // Every established one-use booking-recovery ledger must remain immutable.
  for(const name of ["policy_intake_ai_auto_booking_recovery_attempts","policy_intake_ai_canonical_recovery_attempts","policy_intake_ai_digit_20261126_recovery_attempts","policy_intake_ai_icici_od_http502_recovery","policy_intake_ai_icici_od_second_stage_attempts","policy_intake_ai_icici_recovery_attempts","policy_intake_ai_icici_uncertain_recovery_attempts","policy_intake_ai_nia_finalizer_auth_recovery_attempts","policy_intake_ai_nia_handoff_recovery_attempts","policy_intake_ai_reconciled_recovery_attempts","policy_intake_ai_stranded_claim_recovery","policy_intake_ai_tata_bh_repair_attempts","policy_intake_ai_uiic_haryana_auth_repair_attempts","policy_intake_ai_uiic_haryana_review_attempts","policy_intake_ai_uiic_tractor_recovery_attempts"]){
    assert.ok(sql.includes("from public."+name+" prior_"),name);
  }
  assert.doesNotMatch(sql,/\bdelete\b|\btruncate\b|update\s+public\.(policies|policy_documents|policy_intake_requests|policy_intake_onboarding_drafts)\b/i);
  assert.match(sql,/update public\.policy_intake_ai_processing_queue q/);
});
test("NIA registration recovery is a RULE not a hardcoded intake ID",()=>{
  assert.match(sql,/nia_rj_rto_only_unregistered_v1/);
  assert.match(sql,/n8n_failed_checks__registration_complete/);
  assert.doesNotMatch(sql,/PIR-2612\d\d-|cfa26e42-e25b/);
});
test("worker replays only new source revisions; existing extraction carries on on DB version mismatch",()=>{
  assert.match(worker,/admin\.rpc\("requeue_ai_policy_rulepack_v1",\{p_max:6\}\)/);
  assert.match(worker,/\["42883","PGRST202"\]/);
  assert.match(worker,/admin\.rpc\("claim_policy_intake_ai_queue_v3"/);
  assert.match(worker,/admin\.rpc\("requeue_ai_nia_intra_after_rule_v1"/);
  assert.match(worker,/if\(!preferredIntakeId\)/);
  assert.ok(worker.indexOf('admin.rpc("requeue_ai_policy_rulepack_v1"') < worker.indexOf('admin.rpc("claim_policy_intake_ai_queue_v3"'));
});
