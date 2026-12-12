import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../infra/sql/authorize_digit_b50ee3_finalizer_20261212.sql",import.meta.url),"utf8");
const original=readFileSync(new URL("../../../infra/sql/claim_ai_auto_booking_digit_b50ee3_once_20261212.sql",import.meta.url),"utf8");
assert.match(sql,/canonical_finalizer_changed_rebase_required/);
assert.match(sql,/digit_b50ee3_recovery_schema_not_installed/);
assert.match(sql,/CREATE OR REPLACE FUNCTION public\.finalize_policy_intake_motor_v1\(/);
assert.match(sql,/SECURITY DEFINER/);
const authority=sql.slice(sql.indexOf("select 1 from public.policy_intake_ai_digit_b50ee3_recovery_attempts recover"),sql.indexOf("select 1 from public.policy_intake_ai_reconciled_recovery_attempts r"));
for(const expected of [
 "p_intake_id='3d3130ea-1fa5-4ac8-b4a0-c9aab70ce204'",
 "v_intake.intake_number='PIR-261210-B50EE3'",
 "recover.operator_profile_id=v_actor",
 "old.operator_profile_id=v_actor",
 "recover.state='claimed'",
 "old.state='review_required'",
 "old.failure_code='extraction_review'",
 "old.extraction_fingerprint=recover.extraction_fingerprint",
 "q.parser_id='go_digit_jcb_new_unregistered_native_pdf'",
 "q.checks_passed=18","q.state='verified'",
 "q.document_id=recover.document_id","q.extraction_fingerprint=recover.extraction_fingerprint",
 "d.intake_id=p_intake_id and d.is_current=true",
 "d.storage_bucket=v_intake.storage_bucket",
 "d.storage_path=v_intake.storage_path",
 "v_intake.final_policy_id is null",
])assert.ok(authority.includes(expected),"Missing finalizer source guard: "+expected);
assert.match(original,/CREATE OR REPLACE FUNCTION public\.claim_ai_auto_booking_digit_b50ee3_once_v1\(/);
assert.match(original,/CREATE OR REPLACE FUNCTION public\.finish_ai_auto_booking_digit_b50ee3_once_v1\(/);
assert.equal((sql.match(/CREATE OR REPLACE FUNCTION/g)||[]).length,1);
console.log("Digit exact B50EE3 finalizer authorization migration: source-locked and fail-closed PASS");