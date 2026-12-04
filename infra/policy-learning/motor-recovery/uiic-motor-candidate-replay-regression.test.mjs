import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../supabase/migrations/20261204183000_uiic_motor_source_candidate_rulepack_replay.sql",import.meta.url),"utf8");
const adapter=readFileSync(new URL("../../../apps/web-portal/lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
const profiles=readFileSync(new URL("../../../apps/web-portal/lib/ai-policy-onboarding-eligibility.ts",import.meta.url),"utf8");
const existingReplay=readFileSync(new URL("../../../supabase/migrations/20261204171000_ai_motor_rulepack_source_replays.sql",import.meta.url),"utf8");
test("only exact existing UIIC unsupported queue codes are re-eligible for source preview",()=>{
  for(const x of [
    "uiic_motorcycle_tp_source_candidate_v1",
    "n8n_layout_untrained_uiic_motorcycle_liability",
    "uiic_private_car_bundled_source_candidate_v1",
    "n8n_layout_untrained_uiic_private_car_bundled",
    "on conflict (rule_id,rule_revision) do nothing",
    "uiic_source_candidate_requires_reviewed_rulepack_v1",
  ]) assert.ok(sql.includes(x),x);
  assert.equal((sql.match(/'n8n_layout_untrained_uiic_/g)||[]).length,2);
  assert.doesNotMatch(sql,/\b(?:update|delete|truncate)\s+(?:from\s+)?public\./i);
  assert.doesNotMatch(sql,/\b(?:grant|revoke|alter\s+table|create\s+or\s+replace\s+function)\b/i);
});
test("original parser untouched; only exact insurer headings under reviewed flag route to candidate",()=>{
  assert.ok(adapter.includes('process.env.INSUREIT_UIIC_MOTOR_CANDIDATES_ENABLED==="true"'));
  assert.ok(adapter.includes('process.env.INSUREIT_UIIC_MOTOR_CANDIDATES_ENABLED!=="true"'));
  assert.match(adapter,/UNITED INDIA INSURANCE COMPANY LIMITED/);
  assert.match(adapter,/MOTORCYCLE/);
  assert.match(adapter,/LIABILITY ONLY/);
  assert.match(adapter,/PRIVATE CAR/);
  assert.match(adapter,/BUNDLED WITH 3 YEARS LIABILITY COVER/);
  for(const id of ["united_india_motorcycle_tp_native_pdf","united_india_private_car_bundled_native_pdf"])
    assert.ok(adapter.includes(id),id);
});
test("source-only candidate activation grants no auto-book admission",()=>{
  // Both candidates remain outside the auto-booking parser allowlist.
  const allowed=profiles.split("export const NON_TATA_COMMERCIAL_N8N_IDS = new Set([")[1]?.split("]);")[0]??"";
  assert.ok(allowed.length>100);
  assert.ok(!allowed.includes("united_india_motorcycle_tp_native_pdf"));
  assert.ok(!allowed.includes("united_india_private_car_bundled_native_pdf"));
  assert.ok(adapter.includes('auto_finalize_allowed!==false'));
  assert.ok(existingReplay.includes("i.assigned_to_profile_id is null"));
  assert.ok(existingReplay.includes("q.checks_passed=0 and q.parser_id is null"));
  assert.ok(existingReplay.includes("policy_intake_ai_auto_booking_attempts booking"));
  assert.ok(existingReplay.includes("policy_intake_ai_nia_finalizer_auth_recovery_attempts"));
});
