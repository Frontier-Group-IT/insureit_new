import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const sql=readFileSync(new URL("../../../supabase/migrations/20261214183000_royal_sundaram_car_shield_one_time_recovery.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
const intakeId="26a1e6e6-a0f4-40d9-b968-b67f0240cf9c";
const documentId="19c69b5a-2987-40d2-b563-f15634ae02ee";
const fingerprint="03c90e7e100dc8f4ed68543afec2b1aec71d167854b64ad3de807f2ef59706af";

test("claim pinned to original immutable review, exact PDF, draft revision and assigned RM",()=>{
 for(const evidence of [intakeId,documentId,fingerprint,
   "PIR-261213-C69B07","royal_sundaram_private_car_package_native_pdf",
   "q.checks_passed=19","draft.revision=3",
   "draft.draft_payload->>'vehicleClass'='PCP'",
   "draft.draft_payload->>'policyProduct'='Package'",
   "btrim(coalesce(draft.draft_payload->>'rmName',''))<>''",
   "original.state='review_required' and original.failure_code='commercial_identity_review'",
   "original.finished_at is not null and original.policy_id is null",
   "original.operator_profile_id=p_operator_profile_id",
   "i.final_policy_id is null","i.assigned_to_profile_id is null",
   "q.state='verified' and cardinality(q.exception_codes)=0",
   "q.last_error_code is null","q.lease_id is null and q.leased_until is null",
   "d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path",
   "for update of q skip locked",
   "not exists (select 1 from public.policy_documents p where p.source_intake_id=i.id)",
   "not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts",
   "not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts",
   "not exists (select 1 from public.policy_intake_ai_royal_sundaram_recovery_attempts",
 ])assert.ok(sql.includes(evidence),"missing claim safety: "+evidence);
});
test("SQL ledger is separate, immutable and service-only",()=>{
 for(const evidence of [
  "intake_id uuid primary key","state in ('claimed','booked','review_required','uncertain')",
  "enable row level security",
  "revoke all on public.policy_intake_ai_royal_sundaram_recovery_attempts from public,anon,authenticated",
  "current_user <> 'service_role'",
  "p_limit<>1","on conflict do nothing",
  "where r.intake_id=p_intake_id and r.document_id=p_document_id",
  "r.extraction_fingerprint=p_fingerprint and r.state='claimed'",
  "royal_sundaram_booking_not_canonically_confirmed",
 ])assert.ok(sql.includes(evidence),"missing ledger safety: "+evidence);
 assert.doesNotMatch(sql,/\b(?:delete|truncate|update)\s+(?:from\s+)?public\.policy_intake_ai_auto_booking_attempts\b/i);
 assert.doesNotMatch(sql,/\bupdate\s+public\.policy_intake_ai_auto_booking_recovery_attempts\b/i);
 assert.doesNotMatch(sql,/security definer/i);
});
test("drift-pinned finalizer grants only active same-source canonical claim",()=>{
 for(const evidence of ["a88a3b5c8a1fab19b2e82348196b6b96",
  "royal_sundaram_finalizer_drift","royal_sundaram_authorization_anchor_missing_or_ambiguous",
  "r.operator_profile_id=v_actor and r.state='claimed'",
  "original.operator_profile_id=v_actor",
  "q.document_id=r.document_id and q.extraction_fingerprint=r.extraction_fingerprint",
  "draft.revision=p_expected_revision and draft.revision>=3",
  "not exists (select 1 from public.policy_documents pd where pd.source_intake_id=p_intake_id)",
 ])assert.ok(sql.includes(evidence),"missing finalizer gate: "+evidence);
});
test("worker defaults OFF and only processes a new source-locked recovery claim",()=>{
 assert.ok(worker.includes('process.env.INSUREIT_AI_ROYAL_SUNDARAM_RECOVERY_ENABLED==="true"'));
 assert.ok(worker.includes('admin.rpc("claim_ai_auto_booking_royal_sundaram_recovery_v1"'));
 assert.ok(worker.includes('claim.royalSundaramRecovery?"finish_ai_auto_booking_royal_sundaram_recovery_v1"'));
 assert.ok(worker.includes("await processClaim(claim)"));
 assert.doesNotMatch(worker,/INSUREIT_AI_ROYAL_SUNDARAM_RECOVERY_ENABLED\s*\?\?\s*"true"/);
});
