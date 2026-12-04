import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../supabase/migrations/20261204110000_ai_nia_additional_gcv_source_replay.sql",import.meta.url),"utf8");
test("one-time NIA replay is exact-four, source-bound, and service-only",()=>{
 for(const suffix of ["C506B0","5E6746","88FAE1","F7DCB2"])
  assert.ok(sql.includes("'"+suffix+"'"),"missing exact case "+suffix);
 for(const token of [
  "create table if not exists public.policy_intake_ai_nia_additional_gcv_replays",
  "enable row level security",
  "revoke all on public.policy_intake_ai_nia_additional_gcv_replays from public,anon,authenticated",
  "security invoker",
  "current_user <> 'service_role'",
  "q.parser_id='new_india_cv_native_pdf'",
  "q.checks_passed=16 and q.attempts=1",
  "d.is_current=true",
  "d.storage_bucket=i.storage_bucket",
  "d.storage_path=i.storage_path",
  "i.policy_type='motor' and i.processing_lane='automation'",
  "i.assigned_to_profile_id is null",
  "i.final_policy_id is null",
  "'cpa_premium'=any(q.field_keys)",
  "policy_intake_ai_auto_booking_attempts",
  "policy_intake_ai_canonical_recovery_attempts",
  "for update of q skip locked",
  "on conflict do nothing",
  "if v_marked is null then return false",
  "last_error_code='nia_additional_source_replay_queued'",
  "replay_queue_changed_during_update",
  "grant execute on function public.queue_nia_additional_gcv_source_replay_v1",
 ])assert.ok(sql.includes(token),"missing NIA replay safeguard: "+token);
 assert.doesNotMatch(sql,/delete from public|truncate\s+|security definer/i);
 assert.doesNotMatch(sql,/select\s+public\.queue_nia_additional_gcv_source_replay_v1\s*\(/i);
});
test("only correct prior exception codes can be replayed",()=>{
 assert.ok(sql.includes("q.last_error_code='nia_nia_registration_must_remain_unregistered'"));
 assert.ok(sql.includes("q.last_error_code='nia_nia_untrained_vehicle_or_product_variant'"));
 assert.ok(sql.includes("q.state='exception'"));
 assert.ok(sql.includes("i.status='processing'"));
 assert.ok(sql.includes("q.lease_id is null and q.leased_until is null"));
});
