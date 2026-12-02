import { validateRegistrySnapshot, evaluateShadow } from "./policy-learning-shadow.mjs";

/**
 * Evaluate a privacy-safe fixture corpus against a proposed registry snapshot.
 * This is a release gate, NOT a way to authorize rules automatically.
 * Each fixture is synthetic or sanitized; never include raw PDFs, names, policy IDs,
 * vehicle identity, phone numbers, or confidential document fragments.
 */
export function runLearningCorpus(registry, corpus) {
  validateRegistrySnapshot(registry);
  if (!Array.isArray(corpus) || corpus.length === 0) throw new Error("empty_corpus");
  const seen = new Set();
  const results = [];
  for (const test of corpus) {
    if (!test || !/^[a-z0-9_-]{3,100}$/.test(test.id ?? "")) throw new Error("invalid_case_id");
    if (seen.has(test.id)) throw new Error("duplicate_case_id");
    seen.add(test.id);
    if (!test.input || !test.expected || !["matched", "review"].includes(test.expected.status)) {
      throw new Error("invalid_case_contract");
    }
    const shadow = evaluateShadow(test.input, registry, {status:"unknown"});
    const sameStatus = shadow.match.status === test.expected.status;
    const sameRule = test.expected.status !== "matched" ||
      (test.expected.ruleId === shadow.match.ruleId &&
       test.expected.version === shadow.match.version);
    const sameReason = test.expected.status !== "review" ||
      (!test.expected.reason || test.expected.reason === shadow.match.reason);
    results.push({
      id: test.id,
      passed: sameStatus && sameRule && sameReason,
      actualStatus: shadow.match.status,
      actualRuleId: shadow.match.ruleId ?? null,
      actualVersion: shadow.match.version ?? null,
      actualReason: shadow.match.reason ?? null
    });
  }
  return Object.freeze({
    passed: results.every(item=>item.passed),
    count: results.length,
    passedCount: results.filter(item=>item.passed).length,
    results
  });
}

/** Deny approval unless multiple positive examples and at least one negative example pass.\n * Ambiguity behavior is tested independently in engine-level regressions.
 * Passing this gate alone is NEVER sufficient to approve or publish a rule.
 */
export function checkRulePromotionGate(registry, corpus) {
  const kinds = new Set(corpus.map(c=>c.kind));
  const positives = corpus.filter(c=>c.kind==="positive").length;\n  if (positives < 2 || !kinds.has("negative")) {
    return {eligibleForHumanReview:false, reason:"insufficient_fixture_coverage"};
  }
  const run = runLearningCorpus(registry, corpus);
  return run.passed
    ? {eligibleForHumanReview:true, reason:"synthetic_corpus_passed"}
    : {eligibleForHumanReview:false, reason:"fixture_failures", failingCases:run.results.filter(c=>!c.passed).map(c=>c.id)};
}
