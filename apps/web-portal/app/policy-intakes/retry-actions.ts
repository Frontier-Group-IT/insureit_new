"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { requirePolicyIntakeReviewer, requirePolicyIntakeViewer } from "@/lib/policy-intake-server";
import { aiQueueEnabled, processAiQueueBatch } from "@/lib/ai-policy-onboarding-queue-server";
import { loadPolicyIntakeDuplicateMatches } from "@/lib/policy-intake-duplicate";
import { checkAiBookingReprocessHold } from "@/lib/ai-intake-reprocess-ledger-guard";
import { reprocessAiPolicyIntake } from "@/app/development/ai-policy-onboarding/actions";
import type { PolicyIntakeOcrField } from "@/lib/policy-intake-ocr-service";
import { getPartnerEmployeeIntakeReadScope } from "@/lib/partner-policy-intake-read-access";

/** "Retry Fetch" only requests controlled extraction; it never books a policy.
 * The old manual OCR path is retired. The current AI worker uses a durable
 * versioned queue and lease-protected, current-PDF processing.
 */
export type RetryPolicyIntakeOcrResult =
  | { ok: true; status: "queued" }
  | { ok: false; error: string };

const OPEN = ["processing", "ready_for_review", "in_review", "needs_attention"];
const RESETTABLE = ["failed", "exception", "unsupported"];

export async function getPolicyIntakeOcrRetryState(id: string) {
  await requirePolicyIntakeViewer(id);
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("policy_intake_requests")
    .select("ocr_status").eq("id", id)
    .maybeSingle<{ ocr_status: string }>();
  if (error || !data) return { ok: false as const, retryable: false, error: "Intake status is unavailable." };
  return { ok: true as const, retryable: false, ocrStatus: data.ocr_status };
}

export async function retryPolicyIntakeOcr(id: string): Promise<RetryPolicyIntakeOcrResult> {
  const profile = await requirePolicyIntakeReviewer(id);
  if (!aiQueueEnabled()) return { ok: false, error: "AI Policy Studio extraction queue is not enabled." };
  const admin = createSupabaseAdminClient();
  // An operator's general review capability must not authorize a private
  // Intake outside their read hierarchy. Match the queue page's scope.
  const scope = await getPartnerEmployeeIntakeReadScope({ actor_kind: "employee", profile_id: profile.id });
  let intakeQuery = admin.from("policy_intake_requests")
    .select("id,intake_number,status,policy_type,final_policy_id,created_at,ocr_fields")
    .eq("id", id);
  if (scope.mode === "or") intakeQuery = intakeQuery.or(scope.predicates);
  else if (scope.mode === "submitter") intakeQuery = intakeQuery.eq("submitted_by_profile_id", scope.profileId);
  else if (scope.mode === "none") return { ok: false, error: "This Intake is unavailable." };
  const { data: intake, error: intakeError } = await intakeQuery.maybeSingle<{
      id: string; intake_number: string; status: string; policy_type: string | null;
      final_policy_id: string | null; created_at: string; ocr_fields: PolicyIntakeOcrField[] | null;
    }>();
  if (intakeError || !intake || intake.policy_type !== "motor"
      || !OPEN.includes(intake.status) || intake.final_policy_id) {
    return { ok: false, error: "Only an open, unregistered Motor Intake can be retried." };
  }

  // A retry is not permitted if an existing policy or earlier Intake makes the
  // source a duplicate, or a previous booking may already have committed.
  const matches = await loadPolicyIntakeDuplicateMatches(admin, [intake]);
  if (!matches.ok) return { ok: false, error: "Duplicate verification is unavailable. Nothing was restarted." };
  if (matches.matches.has(id)) return { ok: false, error: "This Intake is a duplicate and cannot be retried." };
  const hold = await checkAiBookingReprocessHold(async table => {
    const { data, error } = await admin.from(table).select("state")
      .eq("intake_id", id).maybeSingle<{ state: string }>();
    return { state: data?.state ?? null, error: Boolean(error) };
  });
  if (hold) return { ok: false, error: "Booking history needs reconciliation before this Intake can be retried." };

  const [{ data: copy, error: copyError }, { data: queue, error: queueError }] = await Promise.all([
    admin.from("policy_intake_documents").select("id").eq("intake_id", id)
      .eq("is_current", true).maybeSingle<{ id: string }>(),
    admin.from("policy_intake_ai_processing_queue")
      .select("document_id,state,retry_after").eq("intake_id", id)
      .maybeSingle<{ document_id: string; state: string; retry_after: string | null }>(),
  ]);
  if (copyError || !copy) return { ok: false, error: "A current private policy PDF is required." };
  if (queueError || !queue) return { ok: false, error: "This PDF has not entered the AI extraction queue." };
  if (queue.document_id !== copy.id) return { ok: false, error: "The PDF changed; refresh after it enters the current queue." };
  if (queue.state === "processing") return { ok: false, error: "The AI worker is already processing this PDF." };

  if (RESETTABLE.includes(queue.state)) {
    // The existing operator-only action contains the queue compare-and-set,
    // duplicate, ledger and current-document guards. Do not bypass its role
    // restriction or introduce an independent queue reset implementation.
    if (!["it_super_user", "super_admin"].includes(profile.role ?? "")) {
      return { ok: false, error: "This failed extraction needs an IT operator in AI Policy Studio." };
    }
    const result = await reprocessAiPolicyIntake(id);
    if (!result.ok) return { ok: false, error: result.error ?? "The queue could not be reset." };
  } else if (queue.state === "pending") {
    if (queue.retry_after && new Date(queue.retry_after).getTime() > Date.now()) {
      return { ok: false, error: "The AI queue is scheduled to retry this PDF. Refresh after its retry window." };
    }
  } else {
    return { ok: false, error: "This queue result is not retryable. Review it in AI Policy Studio." };
  }

  // Execute only the existing one-intake, lease-protected extraction worker.
  // No OCR clearing or policy booking is performed in this action.
  after(async () => {
    try { await processAiQueueBatch({ preferredIntakeId: id, maxBatch: 1 }); }
    catch { console.warn("[policy-intake] requested AI fetch unavailable", { intakeId: id }); }
  });
  revalidatePath("/policy-intakes");
  return { ok: true, status: "queued" };
}
