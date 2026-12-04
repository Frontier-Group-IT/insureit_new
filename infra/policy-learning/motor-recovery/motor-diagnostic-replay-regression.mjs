import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../supabase/migrations/20261204095000_motor_worker_diagnostic_replay_guard.sql",import.meta.url),"utf8");
test("controlled Motor replay cannot run from anonymous or partner sessions",()=>{
 for(const x of [
 "current_user <> 'service_role'",
 "revoke all on public.policy_intake_ai_motor_worker_diagnostic_replays from public,anon,authenticated",
 "revoke all on function public.queue_motor_worker_diagnostic_replay_v1(uuid,uuid,text)",
 "grant execute on function public.queue_motor_worker_diagnostic_replay_v1(uuid,uuid,text)",
 ]) assert.ok(sql.includes(x),x);
});
test("exhausted worker retries require exactly current Motor PDF and three IDs",()=>{
 for(const x of [
 "i.processing_lane='automation'","i.policy_type='motor'","i.final_policy_id is null",
 "i.assigned_to_profile_id is null","d.is_current=true",
 "d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path",
 "q.document_id=p_document_id",
 "right(i.intake_number,6) in ('2A31F2','8D97D4','53C0E4')",
 "i.created_at >= '2026-12-04 00:00:00+00'",
 "i.created_at < '2026-12-05 00:00:00+00'",
 "q.state='failed'","q.attempts=5",
 "q.last_error_code='worker_retryable_failure'",
 "for update of q skip locked",
 ])assert.ok(sql.includes(x),x);
});
test("one-time replay preserves prior attempt history and excludes booking side effects",()=>{
 for(const x of [
 "primary key(intake_id,document_id)",
 "prior_attempts integer not null check(prior_attempts=5)",
 "on conflict do nothing",
 "policy_intake_ai_auto_booking_attempts",
 "policy_intake_ai_canonical_recovery_attempts",
 "v_marked is null then return false",
 "raise exception 'replay_queue_changed_during_update'",
 ])assert.ok(sql.includes(x),x);
 assert.doesNotMatch(sql,/\bdelete\s+from\b|\btruncate\b|\binsert\s+into\s+public\.policies\b|\bdrop\s+table\b/i);
 assert.doesNotMatch(sql,/select\s+public\.queue_motor_worker_diagnostic_replay_v1\s*\(/i);
});
