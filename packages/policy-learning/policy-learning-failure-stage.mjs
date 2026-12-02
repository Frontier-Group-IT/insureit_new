/**
 * Classify failures by FIRST failing stage, not simply the queue badge.
 * Pure, privacy-safe diagnostic decision. No requeue, retry, update or booking.
 */
const CLEAN = /^[a-z0-9_]{1,160}$/;
const safe = value => typeof value === "string" && CLEAN.test(value) ? value : "";
export function classifyLearningException(snapshot) {
  if (!snapshot || typeof snapshot !== "object") {
    return {stage:"unknown",action:"investigate",safeCode:"invalid_snapshot",autoRetry:false};
  }
  const queue = safe(snapshot.queueState);
  const code = safe(snapshot.lastErrorCode);
  const booking = safe(snapshot.bookingFailureCode);
  const recovery = safe(snapshot.recoveryFailureCode);
  const checks = Number.isSafeInteger(snapshot.checksPassed) ? snapshot.checksPassed : 0;
  // A queue can legitimately be "verified" while canonical booking still fails.
  if (booking || recovery) {
    return {stage:"canonical_booking",action:"diagnose_booking_preflight",
      safeCode:booking || recovery,autoRetry:false,extractionVerified:queue==="verified" && checks>0};
  }
  if (code.startsWith("n8n_layout_untrained") || queue==="unsupported") {
    return {stage:"layout_support",action:"propose_parser_candidate",
      safeCode:code || "unsupported_layout",autoRetry:false};
  }
  if (code==="held_source_or_identity_unverified") {
    return {stage:"source_identity",action:"investigate_source_evidence",
      safeCode:code,autoRetry:false};
  }
  if (code==="n8n_review_required" || code==="extraction_review" || queue==="exception") {
    return {stage:"extraction_review",action:"trace_document_validation",
      safeCode:code || "extraction_exception",autoRetry:false};
  }
  if(queue==="verified" && checks>0) {
    return {stage:"extraction_complete",action:"await_independent_booking_preflight",
      safeCode:"extraction_verified",autoRetry:false};
  }
  return {stage:"unknown",action:"investigate",
    safeCode:code || "unknown",autoRetry:false};
}
