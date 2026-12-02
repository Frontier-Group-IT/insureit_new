/**
 * Read-only compatibility bridge for the pre-existing legacy OCR benchmark.
 * No native-PDF parser approvals, PDF text, identities, or raw ground-truth
 * payloads may flow through this module.
 *
 * IMPORTANT: "blind_holdout" records are evaluation-only and MUST NOT be
 * presented as training examples or used to choose a candidate rule.
 */
const SOURCE = new Set(["pdf_operator_verified", "pdf_operator_verified_blind_holdout"]);
const ROLES = new Set(["training", "blind_holdout"]);
const LABEL = /^[A-Za-z][A-Za-z0-9 .&()/'-]{1,98}$/;
const clean = v => typeof v === "string" && LABEL.test(v.trim()) ? v.trim().replace(/\s+/g," ") : null;

export function summarizeLegacyOcrBenchmark(rows) {
  if (!Array.isArray(rows) || rows.length > 10000) throw new Error("invalid_benchmark_rows");
  const groups = new Map();
  const total = {received:rows.length,verified:0,trainingReference:0,blindHoldout:0,rejected:0};
  for(const row of rows) {
    if(!row || typeof row !== "object" ||
      row.truth_status !== "verified" || !SOURCE.has(row.truth_source) ||
      !ROLES.has(row.cohort_role) ||
      !row.truth_verified_at || !row.truth_verified_by) {total.rejected++;continue;}
    const insurer = clean(row.insurer_name);
    const product = clean(row.policy_product);
    if(!insurer || !product) {total.rejected++;continue;}
    total.verified++;
    const role = row.cohort_role;
    if(role === "blind_holdout") total.blindHoldout++; else total.trainingReference++;
    const key=insurer.toUpperCase()+"|"+product.toUpperCase();
    const group=groups.get(key)??{insurer,product,trainingReference:0,blindHoldout:0};
    if(role==="training") group.trainingReference++; else group.blindHoldout++;
    groups.set(key,group);
  }
  return {
    mode:"legacy_reference_only",
    allowedForNativeParserApproval:false,
    forbiddenForAutomaticBooking:true,
    cohort:total,
    families:[...groups.values()].sort((a,b)=>b.trainingReference-a.trainingReference || a.insurer.localeCompare(b.insurer))
  };
}

/**
 * Explicitly deny promotion from historical OCR labels, even if every
 * historical sample was operator verified. Native-PDF evidence remains needed.
 */
export function legacyNativeParserEligibility(report) {
  if(!report || report.mode !== "legacy_reference_only") throw new Error("invalid_legacy_report");
  return {
    eligible:false,
    reason:"native_pdf_current_source_and_contract_validation_required",
    recommendedNextStep:"private_native_pdf_shadow_replay"
  };
}
