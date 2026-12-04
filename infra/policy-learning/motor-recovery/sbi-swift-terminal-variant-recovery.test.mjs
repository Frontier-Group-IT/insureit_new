import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const root=new URL("../../../",import.meta.url);
const sql=readFileSync(new URL("supabase/migrations/20261204194550_ai_sbi_swift_zxi_terminal_variant_recovery.sql",root),"utf8");
const worker=readFileSync(new URL("apps/web-portal/lib/ai-policy-auto-booking-server.ts",root),"utf8");
const variant=readFileSync(new URL("apps/web-portal/lib/policy-product-variant-direct-eligibility.ts",root),"utf8");

test("exact current SBI Swift original terminal attempt and 20/20 source are mandatory",()=>{
 for(const key of [
  "PIR-261203-323CB7",
  "58c61bf5-91f0-4886-97f7-1dcacaabc757",
  "sbi_general_private_car_package_native_pdf",
  "q.checks_passed=20",
  "original.failure_code='product_variant_review'",
  "original.state='review_required'",
  "original.finished_at is not null and original.policy_id is null",
  "original.document_id=q.document_id",
  "original.extraction_fingerprint=q.extraction_fingerprint",
  "d.is_current=true",
  "d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path",
  "q.state='verified'",
  "cardinality(q.exception_codes)=0",
  "i.assigned_to_profile_id is null",
  "i.final_policy_id is null",
  "q.lease_id is null and q.leased_until is null",
  "policy_intake_ai_canonical_recovery_attempts",
  "policy_intake_ai_auto_booking_recovery_attempts",
  "policy_intake_ai_stranded_claim_recovery",
  "policy_intake_onboarding_drafts draft",
  "policy_documents pd",
  "limit p_limit for update of q skip locked",
 ])assert.ok(sql.includes(key),key);
 assert.equal((sql.match(/create table public\.policy_intake_ai_sbi_swift_variant_recovery_attempts/g)||[]).length,1);
 assert.equal((sql.match(/where i\.id='58c61bf5-91f0-4886-97f7-1dcacaabc757'/g)||[]).length,1);
});
test("new unique ledger is service-role-only, terminal and never changes original attempt",()=>{
 for(const key of [
  "primary key references public.policy_intake_requests",
  "enable row level security",
  "revoke all on public.policy_intake_ai_sbi_swift_variant_recovery_attempts from public,anon,authenticated",
  "state in ('claimed','booked','review_required','uncertain')",
  "on conflict do nothing",
  "p_policy_id is null or p_failure_code is not null",
  "i.status='completed' and i.final_policy_id=p_policy_id",
  "pd.policy_id=p.id and pd.source_intake_id=i.id",
  "r.state='claimed'",
  "p_state not in ('booked','review_required','uncertain')",
 ])assert.ok(sql.includes(key),key);
 assert.doesNotMatch(sql,/(?:delete\s+from|truncate\s+table|update\s+public\.(?:policy_intake_ai_auto_booking_attempts|policies|policy_intake_requests|policy_documents))/i);
});
test("all historical one-use recovery attempts block new claims, even if reviewed",()=>{
 const prior=[
 "policy_intake_ai_auto_booking_recovery_attempts",
 "policy_intake_ai_canonical_recovery_attempts",
 "policy_intake_ai_digit_20261126_recovery_attempts",
 "policy_intake_ai_icici_od_http502_recovery",
 "policy_intake_ai_icici_od_second_stage_attempts",
 "policy_intake_ai_icici_recovery_attempts",
 "policy_intake_ai_icici_uncertain_recovery_attempts",
 "policy_intake_ai_nia_finalizer_auth_recovery_attempts",
 "policy_intake_ai_nia_handoff_recovery_attempts",
 "policy_intake_ai_reconciled_recovery_attempts",
 "policy_intake_ai_stranded_claim_recovery",
 "policy_intake_ai_tata_bh_repair_attempts",
 "policy_intake_ai_uiic_haryana_auth_repair_attempts",
 "policy_intake_ai_uiic_haryana_review_attempts",
 "policy_intake_ai_uiic_tractor_recovery_attempts",
 ];
 for(const name of prior)assert.ok(sql.includes("from public."+name+" historical_"),name);
});
test("production finalizer addition is anchored and pinned to reviewed exact live hash",()=>{
 assert.ok(sql.includes("058865978255e7e7cf117ffcb049b5ca"));
 assert.ok(sql.includes("sbi_swift_recovery_finalizer_drift"));
 assert.ok(sql.includes("sbi_swift_recovery_finalizer_anchor_missing_or_ambiguous"));
 assert.ok(sql.includes("repair.operator_profile_id=v_actor and repair.state='claimed'"));
 assert.ok(sql.includes("v_intake.intake_number='PIR-261203-323CB7'"));
 assert.ok(sql.includes("and q.parser_id='sbi_general_private_car_package_native_pdf' and q.checks_passed=20"));
 assert.ok(sql.includes("and not exists (select 1 from public.policy_documents pd where pd.source_intake_id=p_intake_id)"));
 assert.ok(sql.includes("if (length(original_body)-length(replace(original_body,anchor,'')))<>length(anchor)"));
 assert.ok(sql.includes("execute replace(original_body,anchor,replacement)"));
});
test("worker is opt-in, single use and preserves canonical conversion and finish behavior",()=>{
 assert.ok(worker.includes('process.env.INSUREIT_ENABLE_SBI_SWIFT_VARIANT_RECOVERY==="1"'));
 assert.ok(worker.includes('admin.rpc("claim_ai_auto_booking_sbi_swift_variant_recovery_v1"'));
 assert.ok(worker.includes("p_operator_profile_id:operatorId,p_limit:1"));
 assert.ok(worker.includes("sbiSwiftVariantRecovery:true"));
 assert.ok(worker.includes('claim.sbiSwiftVariantRecovery?"finish_ai_auto_booking_sbi_swift_variant_recovery_v1"'));
 assert.ok(worker.includes("convertVerifiedAiIntake(claim.intake_id,true)"));
 assert.ok(worker.includes("finish(claim,\"uncertain\",\"conversion_outcome_unknown\",null)"));
 assert.ok(variant.includes('field("vehicle_model")==="SWIFT ZXI +"'));
 assert.ok(variant.includes('field("vehicle_capacity")==="1197"'));
 assert.ok(variant.includes('map.get("vehicle_fuel_type")?.evidence==="Native PDF: Fuel"'));
 assert.doesNotMatch(sql,/\b(?:create|replace)\s+(?:or\s+replace\s+)?function\s+public\.claim_ai_auto_booking_v1\b/i);
});
