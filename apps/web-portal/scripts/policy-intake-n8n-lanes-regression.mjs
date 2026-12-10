import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { incomingPolicyIntakeLane } from "../lib/policy-ocr-routing-mode.ts";

const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
for(const type of ["motor","non_motor","life","health","unknown"]) {
  assert.equal(incomingPolicyIntakeLane(type,true,true),"automation");
  assert.equal(incomingPolicyIntakeLane(type,false,false),"automation");
}
const upload=read("app/policy-intakes/actions.ts");
const partner=read("app/api/partner/policy-intakes/route.ts");
const worker=read("lib/ai-policy-onboarding-queue-server.ts");
const ai=read("app/development/ai-policy-onboarding/actions.ts");
const bridge=read("lib/policy-intake-semi-auto-n8n.ts");
const handoff=read("app/policy-intakes/handoff-actions.ts");
const register=read("app/policy-intakes/page.tsx");
const studio=read("app/development/ai-policy-onboarding/page.tsx");
const workspace=read("components/development/semi-auto-policy-workspace.tsx");
const retry=read("app/policy-intakes/retry-actions.ts");
const intakeWorkspace=read("components/policy-intake-workspace.tsx");
const buckets=read("lib/policy-intake-status-buckets.ts");
const migration=read("../../supabase/migrations/20261124183000_unified_policy_intake_automation.sql");

assert(upload.includes('processing_lane:"automation"')
  && partner.includes('processing_lane:"automation"'),
  "All upload sources must write the unified automation marker.");
assert(upload.includes("processAiQueueBatch({preferredIntakeId:input.id})")
  && partner.includes("processAiQueueBatch({preferredIntakeId:input.id})"),
  "New uploads must trigger the same durable queue.");
assert(worker.includes('admin.rpc("claim_policy_intake_ai_queue_v3"'),
  "Worker must use the unified queue claim RPC.");
assert(!ai.includes("APPROVED_VARIANT_LEGACY_INTAKES")
  && !ai.includes("transferFailedAiIntakeToManual")
  && !bridge.includes("allowManualLane"),
  "No per-ID/manual-lane conversion bypass may remain.");
assert(handoff.includes('intake.processing_lane!=="manual"')
  && handoff.includes('assignmentQuery=assignmentQuery.eq("processing_lane",intake.processing_lane)')
  && !workspace.includes("transferFailedAiIntakeToManual"),
  "Manual handoff must be lane-guarded and preserve reviewer CAS.");
assert(intakeWorkspace.includes('return row.processing_lane === "manual"')
  && studio.includes('.eq("processing_lane", "automation")'),
  "Normal Operations pending and AI Studio must have separate server-authorized queue scopes.");
assert(!retry.includes("processStoredOcr(")
  && retry.includes("processAiQueueBatch({ preferredIntakeId: id, maxBatch: 1 })")
  && retry.includes("checkAiBookingReprocessHold")
  && retry.includes("requirePolicyIntakeReviewer(id)"),
  "Legacy OCR retry cannot bypass n8n; current worker retry must be scoped and authorized.");
assert(migration.includes("set processing_lane='automation'")
  && migration.includes("set default 'automation'")
  && migration.includes("check (processing_lane = 'automation')")
  && !migration.includes("where i.processing_lane='automation'")
  && migration.includes("drop function if exists public.move_policy_intake_automation_to_manual_v1")
  && migration.includes("i.final_policy_id is null")
  && migration.includes("current_user <> 'service_role'"),
  "DB migration must unify queue routing without weakening booking protection.");
assert(!migration.includes("delete from")&&!migration.includes("truncate ")
  &&!migration.includes("update public.policies"),
  "No policies or current queue states are deleted or reset.");

assert(buckets.includes("export function effectivePolicyIntakeBucket("),
  "Both pages must use a shared, display-only status resolver.");
assert(studio.includes("effectivePolicyIntakeBucket(row,duplicateIds.has(row.id),queue.get(row.id),autoRequested)"),
  "AI Studio must calculate tab counts from the shared effective status.");
assert(register.includes("effectivePolicyIntakeBucket(row, duplicate, evidence, autoRequested)")
  && register.includes("loadAiQueueDisplay(openRows.map(row => row.id))"),
  "The normal Policy Intake register must load AI evidence for the same authorized Intake IDs.");
assert(intakeWorkspace.includes('if (isManualWork(row) || ["completed","duplicate","rejected"].includes(bucket)) bucketCounts[bucket]++')
  && intakeWorkspace.includes("return row.effective_bucket ?? policyIntakeBucket(row, false)"),
  "Normal register counts and rows must share the effective status.");
assert(buckets.includes('queue.exception_codes?.includes("duplicate_policy") === true'),
  "An AI queue error alone must never establish a duplicate.");
assert(buckets.includes('row.assigned_to_profile_id != null') && buckets.includes('row.policy_type !== "motor"'),
  "The automatic-booking presentation must not override assigned or non-Motor workflows.");
assert(!register.includes(".update(") && !studio.includes(".update("),
  "Both lists must remain read-only while reconciling counts.");
console.log("Unified AI Policy Intake automation regression: OK");

const laneMigration=read("../../supabase/migrations/20261201053032_policy_intake_manual_ai_queue_isolation.sql");
assert(laneMigration.includes("check (processing_lane in ('automation','manual'))")
  &&laneMigration.includes("move_policy_intake_automation_to_manual_v2")
  &&laneMigration.includes("where i.processing_lane='automation'"),
  "Explicit queue split and audited transfer must be declared by the new migration.");
assert(register.includes("const rows = allRows;")
  &&intakeWorkspace.includes('if (view === "all") return true;')
  &&intakeWorkspace.includes('if (["open","action","in_review","processing","mine"].includes(view) && !isManualWork(row)) return false;')
  &&intakeWorkspace.includes("Manual Pending")
  &&intakeWorkspace.includes("Awaiting Review"),
  "Normal Intake table layout remains intact, with manual queue labels and lane-specific workspace filtering.");

// Verified extraction is not successful booking: held/assigned records must
// be transferable under the same audited IT-only manual queue workflow.
const verifiedTransferMigration=read("../../supabase/migrations/20261201062057_verified_ai_intake_manual_transfer.sql");
assert(intakeWorkspace.includes("Manual Pending")
  && studio.includes("processing_lane: row.processing_lane")
  && workspace.includes("canOfferManualQueueTransfer(selected)")
  && workspace.includes('["unsupported","exception","failed","verified"]')
  && workspace.includes('[null,undefined,"review_required"]'),
  "AI Studio must show IT transfer for verified but unbooked, nonduplicate Intakes");
assert(verifiedTransferMigration.includes("v_q.state not in ('unsupported','exception','failed','verified')")
  && verifiedTransferMigration.includes("v_auto_state <> 'review_required'")
  && verifiedTransferMigration.includes("v_auto_finished_at is null")
  && verifiedTransferMigration.includes("v_auto_policy_id is not null")
  && verifiedTransferMigration.includes("v_haryana_failure_code='canonical_booking_review'")
  && verifiedTransferMigration.includes("v_haryana_finished_at is not null")
  && verifiedTransferMigration.includes("v_haryana_policy_id is null")
  && verifiedTransferMigration.includes("policy_intake_ai_icici_uncertain_recovery_attempts")
  && verifiedTransferMigration.includes("where id=p_intake_id for update"),
  "Verified manual transfer requires terminal evidence review and blocks active/uncertain booking");
