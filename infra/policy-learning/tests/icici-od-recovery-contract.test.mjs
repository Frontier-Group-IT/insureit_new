import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=relative=>readFileSync(new URL("../../../"+relative,import.meta.url),"utf8");
const sql=read("supabase/migrations/20261203054500_ai_icici_od_one_time_canonical_recovery.sql");
const worker=read("apps/web-portal/lib/ai-policy-auto-booking-server.ts");
const five=["C5CCC9","083DC5","15C491","62A411","0FC191"];
for(const suffix of five) assert.match(sql,new RegExp("PIR-261202-"+suffix));
assert.equal((sql.match(/PIR-261202-/g)??[]).length,5,"no extra intake admitted");
for(const required of [
 "current_user <> 'service_role'","p_limit > 2","i.processing_lane='automation'",
 "i.status='in_review'","i.assigned_to_profile_id is null",
 "i.final_policy_id is null","d.is_current=true","d.storage_bucket=i.storage_bucket",
 "d.storage_path=i.storage_path","q.state='verified'",
 "cardinality(q.exception_codes)=0",
 "q.parser_id='icici_3005_od_n8n_native_pdf'",
 "q.checks_passed=13","a.operator_profile_id=p_operator_profile_id",
 "a.state='review_required'","a.failure_code='canonical_booking_review'",
 "a.finished_at is not null","a.policy_id is null",
 "not exists (","policy_intake_ai_canonical_recovery_attempts",
 "policy_intake_ai_icici_recovery_attempts",
 "policy_intake_ai_auto_booking_recovery_attempts",
 "policy_intake_ai_stranded_claim_recovery",
 "policy_no_normalized","on conflict on constraint",
 "revoke all on function","grant execute on function"
]) assert.ok(sql.includes(required),"missing strict SQL gate: "+required);
assert.match(worker,/INSUREIT_ENABLE_ICICI_OD_ONCE_RECOVERY==="1"/);
assert.match(worker,/claim_ai_auto_booking_icici_od_once_v1/);
assert.match(worker,/p_limit:2/);
assert.match(worker,/canonicalRecovery:true/);
assert.match(worker,/await processClaim\(claim\)/);
assert.doesNotMatch(sql,/\bupdate\s+public\./i);
assert.doesNotMatch(sql,/\bdelete\s+from\b/i);
assert.doesNotMatch(sql,/\binsert\s+into\s+public\.policies\b/i);
console.log("ICICI OD recovery: exact five, feature default-off, safe claim, no booking writes PASS");
