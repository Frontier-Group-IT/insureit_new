/**
 * Preserve only a source-specific United India verification hold that has
 * already passed the 18 primary non-Tata checks. This is a diagnostic,
 * NEVER evidence of eligibility to book or permission to change a draft.
 * Only code enums are returned, never customer/PDF text.
 */
export function classifyUiicPrintedZeroCcHold({
  parserId, primaryFailedChecks, parserOk, failedChecks, warnings, fields,
}) {
  if (parserId !== "united_india_gcv_native_pdf"
      || parserOk !== false
      || !Array.isArray(primaryFailedChecks) || primaryFailedChecks.length !== 0
      || !Array.isArray(failedChecks) || !Array.isArray(warnings)
      || !Array.isArray(fields)) return null;
  const exactly = [
    "year_and_capacity_certified",
    "printed_zero_cubic_capacity_review",
  ];
  if (failedChecks.length !== exactly.length
      || !exactly.every(code => failedChecks.includes(code))
      || !exactly.every(code => warnings.includes("Review required: " + code))
      || warnings.some(w => !exactly.some(code => w === "Review required: " + code)))
    return null;
  // Reject a response that claims both a verified capacity and a 0cc hold.
  if (fields.some(field => field && typeof field === "object"
      && field.key === "vehicle_capacity")) return null;
  return "n8n_uiic_printed_zero_cubic_capacity_review";
}
