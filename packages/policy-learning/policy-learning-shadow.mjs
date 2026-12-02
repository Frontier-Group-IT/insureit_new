import { matchApprovedRule, assertRule } from "./policy-learning-registry.mjs";

/**
 * Review-only registry snapshot. Persist these JSON snapshots in source control;
 * no runtime editing, automatic approvals, network calls or booking side effects.
 * Identifiers are layout families, never policy numbers/customer identifiers.
 */
export function validateRegistrySnapshot(snapshot) {
  if (!snapshot || snapshot.schemaVersion !== 1 ||
      !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 1 ||
      !Array.isArray(snapshot.rules)) throw new Error("invalid_registry_snapshot");
  const identities = new Set();
  for (const rule of snapshot.rules) {
    assertRule(rule);
    const key = rule.id + "@" + rule.version;
    if (identities.has(key)) throw new Error("duplicate_rule_version");
    identities.add(key);
    if (rule.status === "approved") {
      if (!rule.approval || typeof rule.approval.approvedBy !== "string" ||
          !rule.approval.approvedBy.trim() ||
          !/^\\d{4}-\\d{2}-\\d{2}$/.test(rule.approval.approvedOn ?? "") ||
          !Array.isArray(rule.approval.regressionCases) ||
          rule.approval.regressionCases.length < 2 ||
          new Set(rule.approval.regressionCases).size !== rule.approval.regressionCases.length) {
        throw new Error("approved_rule_missing_audit");
      }
      const provider = rule.signals.find(s => s.field === "insurer");
      const product = rule.signals.find(s => s.field === "product");
      if (!provider || !product || provider.op !== "equals" || product.op !== "equals") {
        throw new Error("approved_rule_requires_exact_provider_product");
      }
    }
  }
  return snapshot;
}

/** Never persist customer data, extracted text or personally identifying fields in diagnostics. */
export function evaluateShadow(input, registry, baseline) {
  validateRegistrySnapshot(registry);
  const result = matchApprovedRule(input, registry.rules);
  const baselineStatus = baseline?.status === "verified" ? "verified" :
    baseline?.status === "review" ? "review" : "unknown";
  const baselineParser = typeof baseline?.parserId === "string" ? baseline.parserId : null;
  return {
    mode: "shadow_only",
    registryRevision: registry.revision,
    match: result,
    baselineStatus,
    baselineParser,
    divergence: result.status === "matched" && baselineStatus === "review"
      ? "registry_matches_baseline_reviews"
      : result.status === "review" && baselineStatus === "verified"
        ? "baseline_verifies_registry_reviews"
        : "none",
    bookingAllowed: false,
    writeAllowed: false
  };
}

/** Aggregate diagnostics may be logged; raw PDFs, field values and IDs must not be. */
export function summarizeShadowRuns(outputs) {
  const summary = { total: 0, matched: 0, review: 0, divergent: 0 };
  for (const output of outputs) {
    if (!output || output.mode !== "shadow_only" || output.bookingAllowed !== false ||
        output.writeAllowed !== false) throw new Error("unsafe_shadow_output");
    summary.total++;
    if (output.match.status === "matched") summary.matched++;
    else summary.review++;
    if (output.divergence !== "none") summary.divergent++;
  }
  return summary;
}
