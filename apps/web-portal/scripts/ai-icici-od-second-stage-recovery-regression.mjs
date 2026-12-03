import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const migration=readFileSync(new URL("../../../supabase/migrations/20261203070000_ai_icici_od_second_stage_safe_recovery.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
const prior=readFileSync(new URL("../../../supabase/migrations/20261203054500_ai_icici_od_one_time_canonical_recovery.sql",import.meta.url),"utf8");
const ids=[
 "PIR-261202-C5CCC9","PIR-261202-083DC5","PIR-261202-15C491",
 "PIR-261202-62A411","PIR-261202-0FC191",
];
for(const id of ids){
 assert.ok(migration.includes(id),"missing incident allowlist "+id);
 assert.ok(prior.includes(id),"not a previously authorized incident "+id);
}
for(const clause of [
 "md5(current_body)<>'a3a664c5a40c846882895836af5dd1ee'",
 "create table public.policy_intake_ai_icici_od_second_stage_attempts",
 "intake_id uuid primary key",
 "enable row level security",
 "revoke all on public.policy_intake_ai_icici_od_second_stage_attempts from public,anon,authenticated",
 "current_user <> 'service_role'",
 "p_limit<>1",
 "a.operator_profile_id=p_operator_profile_id",
 "c.operator_profile_id=p_operator_profile_id",
 "a.state='review_required' and a.finished_at is not null",
 "c.state='review_required' and c.finished_at is not null",
 "a.failure_code='canonical_booking_review'",
 "c.failure_code='canonical_booking_review'",
 "c.recovery_reason='canonical_claim_authorization_fix'",
 "a.document_id=q.document_id",
 "c.document_id=q.document_id",
 "a.extraction_fingerprint=q.extraction_fingerprint",
 "c.extraction_fingerprint=q.extraction_fingerprint",
 "q.state='verified' and cardinality(q.exception_codes)=0",
 "q.parser_id='icici_3005_od_n8n_native_pdf'",
 "q.checks_passed=13",
 "d.is_current=true and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path",
 "draft.revision>=1",
 "i.final_policy_id is null",
 "i.assigned_to_profile_id is null",
 "not exists (select 1 from public.policies p where p.policy_no_normalized",
 "peer.id<>i.id and peer.status not in ('rejected','completed')",
 "peer_draft.draft_payload->>'policyNo'",
 "policy_intake_ai_icici_recovery_attempts x where x.intake_id=i.id",
 "policy_intake_ai_auto_booking_recovery_attempts x where x.intake_id=i.id",
 "policy_intake_ai_stranded_claim_recovery x where x.intake_id=i.id",
 "policy_intake_ai_icici_od_second_stage_attempts x where x.intake_id=i.id",
 "on conflict on constraint policy_intake_ai_icici_od_second_stage_attempts_pkey do nothing",
 "s.operator_profile_id=v_actor",
 "s.state='claimed'",
 "q.document_id=s.document_id",
 "q.extraction_fingerprint=s.extraction_fingerprint",
 "public.onboard_motor_policy_commercial_status_v2(p_payload)",
 "v_draft.revision<>p_expected_revision",
 "p_state not in ('booked','review_required','uncertain')",
 "s.state='claimed'",
 "get diagnostics changed=row_count",
])assert.ok(migration.includes(clause),"missing second-stage SQL guard "+clause);
assert.doesNotMatch(migration,/\b(?:delete|truncate)\s+from\s+public\.policy_intake_ai_\w+/i);
assert.doesNotMatch(migration,/\bupdate\s+public\.policy_intake_ai_(?:auto_booking_attempts|canonical_recovery_attempts|icici_recovery_attempts|stranded_claim_recovery)/i);
assert.ok(worker.includes('INSUREIT_ENABLE_ICICI_OD_SECOND_STAGE_RECOVERY==="1"'));
assert.ok(worker.includes('admin.rpc("claim_ai_auto_booking_icici_od_second_stage_v1"'));
assert.ok(worker.includes('claim.iciciOdSecondStage?"finish_ai_auto_booking_icici_od_second_stage_v1"'));
assert.ok(worker.includes("p_operator_profile_id:operatorId,p_limit:1"));
assert.ok(worker.includes("await processClaim(claim)"));
const first=worker.indexOf('admin.rpc("claim_ai_auto_booking_icici_od_once_v1"');
const second=worker.indexOf('admin.rpc("claim_ai_auto_booking_icici_od_second_stage_v1"');
const legacy=worker.indexOf('admin.rpc("claim_ai_auto_booking_icici_recovery_v1"');
assert.ok(first>=0&&second>first&&legacy>second);
console.log("ICICI OD exact-five second-stage ledger, current-PDF and service-only authorization guards PASS");
