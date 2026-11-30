/**
 * Map exact, server-owned n8n handoff failure messages to stable, nonsensitive
 * review codes. This does not authorize a retry, draft write, or booking.
 * Any new/ambiguous error still uses canonical_handoff_review.
 */
const reasons = new Map([
  ["The n8n extraction changed after review. Run n8n again and check the new fields before continuing.","canonical_handoff_pdf_changed"],
  ["This commercial PDF is not eligible for direct verified handoff; check its insurer-specific evidence before booking.","canonical_handoff_insurer_evidence"],
  ["The validated n8n premium breakdown is missing.","canonical_handoff_premium_missing"],
  ["n8n validation warnings must be resolved before creating an onboarding draft.","canonical_handoff_source_warnings"],
  ["Development policy handoff requires authorized IT/Admin access.","canonical_handoff_operator_scope"],
  ["The signing-date proposal or saved draft changed. Review the current PDF and confirm again.","canonical_handoff_signing_evidence_changed"],
]);
export function classifyCanonicalHandoffReview(issue) {
 if (!issue || typeof issue !== "object"
     || issue.field !== "Canonical Intake handoff"
     || typeof issue.message !== "string") return null;
 return reasons.get(issue.message) || null;
}
