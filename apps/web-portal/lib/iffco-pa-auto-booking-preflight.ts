import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { resolvePolicyIntermediarySource } from "@/lib/policy-intermediary-source";

/**
 * Read-only gate for the dedicated IFFCO Tokio PA automatic-booking lane.
 * This intentionally does not claim or create a policy. A separate atomic
 * claim/finalize transaction must recheck these predicates at commit time.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA256 = /^[a-f0-9]{64}$/i;
const PARSER = "iffco_tokio_individual_pa_native_pdf";

export type PaBookingPreflight =
  | { ok: false; reason: string }
  | { ok: true; intakeId: string; documentId: string; fingerprint: string;
      source: { intermediaryCode: string; leadSource: string; leadSourceType: string; leadSourceId: string | null; rmName: string };
      mobile: string; riskLocation: string; policyNumber: string };

export async function preflightIffcoPaAutoBooking(input: {
  intakeId: string; documentId: string; fingerprint: string; policyNumber: string;
  operatorProfileId: string;
}): Promise<PaBookingPreflight> {
  const fail = (reason: string): PaBookingPreflight => ({ ok: false, reason });
  if (!UUID.test(input.intakeId) || !UUID.test(input.documentId) ||
      !UUID.test(input.operatorProfileId) ||
      !SHA256.test(input.fingerprint)) return fail("invalid_claim_identity");
  const policyNumber = input.policyNumber.trim().toUpperCase().replace(/\s+/g, "");
  if (!/^54P[0-9]{5,}$/.test(policyNumber)) return fail("unverified_pa_policy_number");
  const admin = createSupabaseAdminClient();
  const [{ data: intake, error: intakeError }, { data: document, error: documentError },
    { data: queue, error: queueError }] = await Promise.all([
    admin.from("policy_intake_requests")
      .select("id,policy_type,status,processing_lane,final_policy_id,assigned_to_profile_id,customer_mobile,lead_source_code,lead_source_name,lead_source_type,lead_source_id,storage_bucket,storage_path")
      .eq("id", input.intakeId).maybeSingle(),
    admin.from("policy_intake_documents")
      .select("id,intake_id,is_current,storage_bucket,storage_path")
      .eq("id", input.documentId).eq("intake_id", input.intakeId).maybeSingle(),
    admin.from("policy_intake_ai_processing_queue")
      .select("intake_id,document_id,extraction_fingerprint,parser_id,state,exception_codes")
      .eq("intake_id", input.intakeId).eq("document_id", input.documentId).maybeSingle(),
  ]);
  if (intakeError || documentError || queueError || !intake || !document || !queue)
    return fail("source_evidence_unavailable");
  if (intake.policy_type !== "non_motor" || intake.final_policy_id || intake.assigned_to_profile_id ||
      intake.processing_lane !== "automation" ||
      !["ready_for_review", "in_review", "needs_attention"].includes(intake.status))
    return fail("intake_not_auto_bookable");
  if (!document.is_current || !document.storage_bucket || !document.storage_path ||
      document.storage_bucket !== intake.storage_bucket || document.storage_path !== intake.storage_path)
    return fail("source_pdf_not_current");
  if (queue.state !== "verified" || queue.parser_id !== PARSER ||
      queue.extraction_fingerprint !== input.fingerprint ||
      !Array.isArray(queue.exception_codes) || queue.exception_codes.length)
    return fail("extraction_not_verified");
  const mobile = String(intake.customer_mobile ?? "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9][0-9]{9}$/.test(mobile)) return fail("intake_mobile_invalid");
  const intermediaryCode = String(intake.lead_source_code ?? "").trim();
  const leadSource = String(intake.lead_source_name ?? "").trim();
  const leadSourceType = String(intake.lead_source_type ?? "").trim();
  if (!intermediaryCode || !leadSource || !leadSourceType)
    return fail("intermediary_source_unresolved");
  const intermediaryType = ({posp:"POSP",misp:"MISP",partner:"SIBL / Partner"} as Record<string,string>)[leadSourceType.toLowerCase()];
  if (!intermediaryType) return fail("intermediary_type_unsupported");
  const verifiedSource = await resolvePolicyIntermediarySource({
    intermediaryType, intermediaryCode, leadSource,
  });
  if (!verifiedSource.ok ||
      verifiedSource.source.leadSource.toLowerCase() !== leadSource.toLowerCase())
    return fail("intermediary_master_mismatch");
  const { data: intermediary, error: intermediaryError } = await admin.from("intermediaries")
    .select("associate_profile_id").eq("intermediary_code", intermediaryCode)
    .eq("account_status","active").limit(2);
  if (intermediaryError || intermediary?.length !== 1 ||
      !intermediary[0].associate_profile_id) return fail("rm_assignment_unresolved");
  const { data: rm, error: rmError } = await admin.from("profiles")
    .select("full_name,is_active").eq("id",intermediary[0].associate_profile_id)
    .maybeSingle();
  if (rmError || !rm?.is_active || !rm.full_name?.trim())
    return fail("rm_master_unavailable");
  const rmName = rm.full_name.trim();
  const { data: existing, error: existingError } = await admin.from("policies")
    .select("id").eq("policy_no_normalized", policyNumber).limit(1);
  if (existingError) return fail("policy_duplicate_lookup_failed");
  if (existing?.length) return fail("duplicate_policy_number");
  // Legacy policies may not have a populated normalized number. Match
  // canonicalized original numbers too, rather than relying on one column.
  const { data: originalMatches, error: originalError } = await admin
    .from("policies").select("id")
    .ilike("policy_no", policyNumber).limit(1);
  if (originalError) return fail("policy_duplicate_lookup_failed");
  if (originalMatches?.length) return fail("duplicate_policy_number");
  const { data: prior, error: priorError } = await admin.from("policy_intake_ai_auto_booking_attempts")
    .select("intake_id,state,operator_profile_id,document_id,extraction_fingerprint")
    .eq("intake_id", input.intakeId).limit(2);
  if (priorError) return fail("booking_ledger_unavailable");
  // Preflight must be tied to the single durable claim made by the worker.
  // No unclaimed, terminal or different-operator booking may proceed.
  if (prior?.length !== 1 || prior[0].state !== "claimed" ||
      prior[0].operator_profile_id !== input.operatorProfileId ||
      prior[0].document_id !== input.documentId ||
      prior[0].extraction_fingerprint !== input.fingerprint)
    return fail("active_booking_claim_mismatch");
  return { ok: true, intakeId: input.intakeId, documentId: input.documentId,
    fingerprint: input.fingerprint, policyNumber, mobile,
    source: { intermediaryCode, leadSource, leadSourceType,
      leadSourceId: intake.lead_source_id ?? null, rmName },
    riskLocation: /frontier\s+trucks/i.test(leadSource) ? "Jabalpur" : "" };
}
